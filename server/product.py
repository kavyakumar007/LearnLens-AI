import datetime as dt
import time
from collections import Counter, defaultdict

from fastapi import Depends, Query
from pydantic import BaseModel, Field

from .auth import admin, api, current, require
from .db import add, engine, events, feedback, rows, s, sources, track, users


class Feedback(BaseModel):
    category: str = Field(max_length=60)
    body: str = Field(min_length=1, max_length=4000)


@api.post("/feedback")
def send(d: Feedback, u=Depends(current)):
    with engine.begin() as c:
        add(c, feedback, owner=u["id"], **d.model_dump())
        track(c, u["id"], "feedback_submitted")


@api.put("/feedback/{id}")
def review(id: str, d: dict, u=Depends(current)):
    require(admin(u), "Admin required", 403)
    require(
        d.get("status")
        in ["New", "Reviewing", "Planned", "In Progress", "Resolved", "Declined"],
        "Invalid status",
        422,
    )
    with engine.begin() as c:
        c.execute(
            feedback.update().where(feedback.c.id == id).values(status=d["status"])
        )


def pct(a, b):
    return str(round(100 * a / b, 1)) + "%" if b else None


def summarize(all_events, profiles, days, now):
    day = int(now // 86400)
    window = [e for e in all_events if e["created"] >= now - days * 86400]
    daily = defaultdict(lambda: dict(active=set(), new=0))
    byuser = defaultdict(set)
    sessions = {}
    starts = {}
    success = set()
    first = {}
    votes = {}
    passive = {
        "source_ready",
        "file_processing_failed",
        "media_seconds",
        "answer_failed",
        "notes_generated",
        "quiz_generated",
        "card_generated",
    }
    for e in sorted(all_events, key=lambda x: x["created"]):
        uid, t, name = e["owner"], e["created"], e["name"]
        if name in passive:
            continue
        if t >= now - days * 86400 and name in (
            "answer_marked_helpful",
            "answer_marked_unhelpful",
        ):
            votes[uid, e["target"]] = name
        byuser[uid].add(int(t // 86400))
        if uid not in sessions or t - sessions[uid] > 1800:
            starts[uid] = (t, set())
        sessions[uid] = t
        start, generated = starts[uid]
        if name == "answer_generated":
            generated.add(e["target"])
            first.setdefault(uid, t)
        if (
            name in ("citation_clicked", "answer_marked_helpful")
            and e["target"] in generated
            and start >= now - 604800
        ):
            success.add((uid, start))
        if t >= now - days * 86400:
            row = daily[
                dt.datetime.fromtimestamp(t, dt.timezone.utc).date().isoformat()
            ]
            row["active"].add(uid)
            if name == "signup_completed":
                row["new"] += 1

    def active(n):
        return len(
            {
                e["owner"]
                for e in all_events
                if e["name"] not in passive and e["created"] >= now - 86400 * n
            }
        )

    counts = Counter(e["name"] for e in window)

    def unique(name):
        return {e["target"] for e in window if e["name"] == name}

    def avg(nums):
        return round(sum(nums) / len(nums), 2) if nums else None

    times = [first[p["id"]] - p["created"] for p in profiles if p["id"] in first]
    metrics = {
        "Users": len(profiles),
        "Weekly successful learning sessions": len(success),
        "DAU": active(1),
        "WAU": active(7),
        "MAU": active(30),
        "Activation": pct(len(times), len(profiles)),
        "Mean seconds to first answer": avg(times),
        "Mean answer seconds": avg(
            [x["value"] for x in window if x["name"] == "answer_generated"]
        ),
        "Helpful votes": pct(
            sum(v == "answer_marked_helpful" for v in votes.values()),
            len(votes),
        ),
        "Citation opens per grounded answer": pct(
            len(unique("citation_clicked") & unique("answer_generated")),
            len(unique("answer_generated")),
        ),
        "Upload success": pct(
            len(unique("source_ready") & unique("file_upload_completed")),
            len(unique("file_upload_completed")),
        ),
        "Quiz completion": pct(
            len(unique("quiz_generated") & unique("quiz_completed")),
            len(unique("quiz_generated")),
        ),
        "Questions per active user": round(counts["question_asked"] / active(days), 2)
        if active(days)
        else None,
    }
    for n in (1, 7, 30):
        eligible = [p for p in profiles if int(p["created"] // 86400) + n < day]
        metrics[f"Day {n} retention"] = pct(
            sum(int(p["created"] // 86400) + n in byuser[p["id"]] for p in eligible),
            len(eligible),
        )
    for row in daily.values():
        row["active"] = len(row["active"])
    return dict(metrics=metrics, daily=daily, events=counts)


@api.get("/admin")
def dashboard(days: int = Query(7, ge=1, le=90), u=Depends(current)):
    require(admin(u), "Admin required", 403)
    with engine.begin() as c:
        out = summarize(
            rows(c, events),
            c.execute(s.select(users.c.id, users.c.created)).mappings().all(),
            days,
            time.time(),
        )
        out["metrics"]["Storage MB"] = round(
            (c.scalar(s.select(s.func.sum(sources.c.size))) or 0) / 1048576, 2
        )
        out["feedback"] = [
            {k: x[k] for k in ("id", "category", "body", "status")}
            for x in rows(c, feedback)
        ]
        return out


from .auth import access
from .db import members, one


@api.get("/spaces/{w}/members")
def listmembers(w: str, u=Depends(current)):
    with engine.begin() as c:
        access(c, u, w, own=True)
        return rows(c, members, members.c.wid == w)


@api.post("/spaces/{w}/members")
def invite(w: str, d: dict, u=Depends(current)):
    with engine.begin() as c:
        access(c, u, w, own=True)
        email = str(d.get("email", "")).strip().lower()
        require(
            d.get("role") in ("Viewer", "Editor")
            and "@" in email
            and email != u["email"],
            "Invalid invite",
            422,
        )
        require(
            not one(c, members, members.c.wid == w, members.c.email == email),
            "Revoke the old invitation first",
            409,
        )
        return add(c, members, wid=w, email=email, role=d["role"])


@api.post("/accept/{id}")
def accept(id: str, u=Depends(current)):
    with engine.begin() as c:
        m = one(
            c,
            members,
            members.c.id == id,
            members.c.email == u["email"],
            members.c.accepted.is_(False),
        )
        require(m)
        require(time.time() - m["created"] < 604800, "Expired invitation", 410)
        c.execute(members.update().where(members.c.id == id).values(accepted=True))
        track(c, u["id"], "workspace_shared", m["wid"])


@api.delete("/members/{id}")
def revoke(id: str, u=Depends(current)):
    with engine.begin() as c:
        m = one(c, members, members.c.id == id)
        require(m)
        access(c, u, m["wid"], own=True)
        c.execute(members.delete().where(members.c.id == id))
