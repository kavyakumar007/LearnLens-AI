import datetime as dt
import re

from fastapi import Depends
from pydantic import BaseModel, Field

from .auth import access, api, current, require
from .chat import cite, owned
from .db import add, chunks, engine, env, items, one, rows, s, sources, track


def findtopics(c, u, w, files, parts):
    custom = one(
        c, items, items.c.owner == u["id"], items.c.wid == w, items.c.kind == "Topics"
    )
    if custom:
        return custom["payload"]["topics"]
    names = {}
    for b in parts:
        if files[b["sid"]]["kind"] != "Syllabus":
            continue
        for line in re.split(r"[\n;,]", b["body"]):
            name = re.sub(
                r"^(?:unit|chapter|module)?\s*[\dIVX]*[\s.):–-]+",
                "",
                line.strip(),
                flags=re.I,
            ).strip()
            if 1 < len(name) <= 95:
                names[name.lower()] = name
    return list(names.values())[:100]


def performance(qs):
    n = sum(len(q["questions"]) for q in qs)
    return (round(100 * sum(q["correct"] for q in qs) / n) if n else None, n)


def analyze(c, u, w):
    access(c, u, w)
    files = {
        f["id"]: f
        for f in rows(c, sources, sources.c.wid == w, sources.c.status == "Ready")
    }
    parts = (
        c.execute(
            s.select(chunks.c.id, chunks.c.sid, chunks.c.body, chunks.c.loc)
            .where(chunks.c.sid.in_(files))
            .order_by(chunks.c.sid, chunks.c.seq)
        )
        .mappings()
        .all()
    )
    topics = findtopics(c, u, w, files, parts)
    records = rows(c, items, items.c.owner == u["id"], items.c.wid == w)
    quizzes = [
        m["payload"] for m in records if m["kind"] == "Quiz" and "score" in m["payload"]
    ]
    tasks = [m for m in records if m["kind"] == "Task"]
    papers = [k for k in files if files[k]["kind"] == "Past paper"]
    result = []
    for name in topics:
        matches = []
        questions = {}
        pattern = re.compile(r"(?<!\w)" + re.escape(name) + r"(?!\w)", re.I)
        for b in parts:
            if not pattern.search(b["body"]):
                continue
            f = files[b["sid"]]
            if f["kind"] == "Syllabus":
                continue
            if f["kind"] != "Past paper":
                matches.append(cite(b, f))
                continue
            for line in b["body"].splitlines():
                if not pattern.search(line):
                    continue
                marks = re.search(r"(\d+)\s*(?:marks?|pts?)\b", line, re.I)
                year = re.search(r"\b(?:19|20)\d{2}\b", f["name"] + " " + line)
                questions[b["sid"], line.strip()] = dict(
                    line=line,
                    marks=int(marks[1]) if marks else None,
                    year=year[0] if year else None,
                    ref=cite(b, f),
                )
        score, n = performance(
            [q for q in quizzes if q["topic"].casefold().strip() == name.casefold()]
        )
        count = len(set(key[0] for key in questions))
        freq = count / len(papers) if papers else 0
        priority = round(
            100
            * (
                0.45 * freq
                + 0.4 * (1 - score / 100 if n else 0.5)
                + 0.15 * int(not matches)
            )
        )
        result.append(
            dict(
                name=name,
                refs=matches[:4],
                questions=list(questions.values()),
                papers=count,
                frequency=round(100 * freq),
                score=score,
                count=n,
                priority=priority,
            )
        )
    assessed = sum(t["count"] > 0 for t in result)
    overall, _ = performance(quizzes)
    score, n = performance(
        [
            q
            for q in quizzes
            if q["topic"].casefold().strip() in {name.casefold() for name in topics}
        ]
    )
    coverage = round(100 * assessed / len(topics)) if topics else None
    available = (
        round(100 * sum(bool(t["refs"]) for t in result) / len(topics))
        if topics
        else None
    )
    completion = (
        round(100 * sum(bool(x["payload"]["done"]) for x in tasks) / len(tasks))
        if tasks
        else None
    )
    weights = [float(x) for x in env("READINESS_WEIGHTS", "40,25,20").split(",")]
    require(
        len(weights) == 3 and all(0 <= v <= 100 for v in weights) and sum(weights) > 0,
        "Invalid readiness weights",
        503,
    )
    readiness = None
    if (
        n >= 10
        and assessed >= min(3, len(topics))
        and coverage
        and coverage >= 50
        and completion is not None
    ):
        readiness = round(
            sum(w * v for w, v in zip(weights, [score, coverage, completion]))
            / sum(weights)
        )
    return dict(
        topics=sorted(result, key=lambda x: -x["priority"]),
        performance=overall,
        count=n,
        available=available,
        assessed=coverage,
        revision=completion,
        readiness=readiness,
        weights=weights,
        papers=len(papers),
    )


@api.get("/spaces/{w}/exam")
def report(w: str, u=Depends(current)):
    with engine.begin() as c:
        return analyze(c, u, w)


@api.put("/spaces/{w}/topics")
def topics(w: str, d: list[str], u=Depends(current)):
    with engine.begin() as c:
        access(c, u, w)
        names = list(
            {
                x.strip()[:100].casefold(): x.strip()[:100] for x in d if x.strip()
            }.values()
        )
        require(0 < len(names) <= 100, "Enter 1–100 topics", 422)
        c.execute(
            items.delete().where(
                items.c.wid == w, items.c.owner == u["id"], items.c.kind == "Topics"
            )
        )
        add(c, items, wid=w, owner=u["id"], kind="Topics", payload={"topics": names})
        track(c, u["id"], "topics_reviewed", w)


class Plan(BaseModel):
    exam: dt.date
    hours: float = Field(gt=0, le=12)
    start: dt.time
    pause: int = Field(ge=0, le=60)
    utc_offset: int = Field(default=0, ge=-720, le=840)


def schedule(topics, d, now=None):
    now = now or dt.datetime.now(dt.timezone(dt.timedelta(minutes=d.utc_offset)))
    today = now.date()
    days = (d.exam - today).days
    require(1 <= days <= 365, "Choose an exam within the next year", 422)
    minutes = int(d.hours * 60)
    start = d.start.hour * 60 + d.start.minute
    require(
        minutes >= 15 and start + minutes <= 1440,
        "Allow at least 15 minutes and finish before midnight",
        422,
    )
    slots = []
    for day in range(days):
        offset = 0
        if day == 0 and start * 60 < now.hour * 3600 + now.minute * 60 + now.second:
            continue
        while offset + 15 <= minutes and len(slots) < len(topics) * 3:
            duration = min(45, minutes - offset)
            i = len(slots)
            topic = topics[i % len(topics)]
            date = today + dt.timedelta(days=day)
            at = dt.datetime.combine(date, d.start) + dt.timedelta(minutes=offset)
            slots.append(
                dict(
                    title=["Study", "Practice", "Revise"][i // len(topics)]
                    + " · "
                    + topic["name"],
                    body=str(date),
                    refs=topic["refs"][:2],
                    payload=dict(
                        start=at.strftime("%H:%M"),
                        end=(at + dt.timedelta(minutes=duration)).strftime("%H:%M"),
                        minutes=duration,
                        done=False,
                        exam=str(d.exam),
                        budget=minutes,
                        utc_offset=d.utc_offset,
                    ),
                )
            )
            offset += duration + d.pause
    return slots


@api.post("/spaces/{w}/plan")
def plan(w: str, d: Plan, u=Depends(current)):
    with engine.begin() as c:
        topics = analyze(c, u, w)["topics"]
        require(topics, "Review syllabus topics first", 422)
        slots = schedule(topics, d)
        require(slots, "No future time fits. Choose a later start or exam date.", 422)
        c.execute(
            items.delete().where(
                items.c.wid == w, items.c.owner == u["id"], items.c.kind == "Task"
            )
        )
        for x in slots:
            add(c, items, kind="Task", owner=u["id"], wid=w, **x)
        track(c, u["id"], "study_plan_created", w)
        return len(slots)


@api.put("/tasks/{id}")
def task(id: str, date: dt.date, done: bool, u=Depends(current)):
    with engine.begin() as c:
        m = owned(c, u, id)
        require(m["kind"] == "Task")
        p = m["payload"]
        require(str(date) < p["exam"], "Choose a day before the exam", 422)
        if str(date) != m["body"]:
            local = dt.datetime.now(
                dt.timezone(dt.timedelta(minutes=p.get("utc_offset", 0)))
            )
            require(
                str(date) + "T" + p["start"] >= local.strftime("%Y-%m-%dT%H:%M"),
                "Choose a future time",
                422,
            )
        other = [
            x["payload"]
            for x in rows(
                c,
                items,
                items.c.owner == u["id"],
                items.c.wid == m["wid"],
                items.c.kind == "Task",
                items.c.id != id,
                items.c.body == str(date),
            )
        ]
        require(
            sum(x["minutes"] for x in other) + p["minutes"] <= p["budget"]
            and all(x["start"] != p["start"] for x in other),
            "That slot is full",
            409,
        )
        if done and not p["done"]:
            track(c, u["id"], "study_task_completed", id)
        c.execute(
            items.update()
            .where(items.c.id == id)
            .values(body=str(date), payload=dict(p, done=done))
        )
