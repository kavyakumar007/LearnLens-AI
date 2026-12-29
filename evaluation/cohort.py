"""Run from the repo root with python -m evaluation.cohort. Local model endpoints only."""

import datetime as dt
import io
import json
import os
import re
import secrets
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlparse

from fastapi.testclient import TestClient
from reportlab.pdfgen.canvas import Canvas

# Term, single target sentence, question, mandatory fragments.
cases = [
    (
        "Deadlock",
        "Deadlock occurs when processes wait indefinitely for resources held by each other.",
        "What is deadlock?",
        ["wait", "resources"],
    ),
    (
        "Evaporation",
        "Evaporation changes liquid water into water vapor at the surface.",
        "What does evaporation change liquid water into?",
        ["vapor"],
    ),
    (
        "Opportunity cost",
        "Opportunity cost is the value of the next best alternative forgone.",
        "Define opportunity cost.",
        ["alternative", "value"],
    ),
    (
        "Median",
        "The median is the middle value of an ordered list with an odd count.",
        "How do I find the median for an odd count?",
        ["middle", "order"],
    ),
    (
        "Cache",
        "A cache stores frequently requested data to reduce access time.",
        "Why use a cache?",
        ["access", "time"],
    ),
    (
        "Inertia",
        "Inertia is the tendency of matter to resist changes in motion.",
        "What is inertia?",
        ["resist", "motion"],
    ),
    (
        "Metaphor",
        "A metaphor describes one thing as another to suggest a resemblance.",
        "What does a metaphor do?",
        ["another", "resemblance"],
    ),
    (
        "Break-even",
        "At the break-even point total revenue equals total costs.",
        "When does a business break even?",
        ["revenue", "cost"],
    ),
    (
        "Primary key",
        "A primary key uniquely identifies each row in a database table.",
        "Which field distinguishes records in a table?",
        ["primary key", "row"],
    ),
    (
        "Queue",
        "A queue removes items in the same order they were added.",
        "How does a queue remove items?",
        ["order", "added"],
    ),
]


if os.getenv("COHORT_SIZE") == "25":
    cases.extend(
        [
            (
                "Osmosis",
                "Osmosis moves water across a selectively permeable membrane.",
                "What crosses a membrane during osmosis?",
                ["water"],
            ),
            (
                "Inflation",
                "Inflation is a sustained rise in the general price level.",
                "What is inflation?",
                ["rise", "price"],
            ),
            (
                "Friction",
                "Friction opposes relative motion between surfaces in contact.",
                "What does friction oppose?",
                ["motion"],
            ),
            (
                "Mean",
                "Calculate the arithmetic mean by dividing the sum by the number of values.",
                "How is the arithmetic mean calculated?",
                ["sum", "number"],
            ),
            (
                "Chlorophyll",
                "Chlorophyll absorbs light energy in green plants.",
                "Which pigment absorbs light energy in green plants?",
                ["chlorophyll"],
            ),
            (
                "Stack",
                "A stack removes the most recently added element first.",
                "Which element does a stack remove first?",
                ["recent", "added"],
            ),
            (
                "Depreciation",
                "Depreciation allocates the cost of an asset over its useful life.",
                "What does depreciation allocate?",
                ["cost", "asset"],
            ),
            (
                "Alliteration",
                "Alliteration repeats initial consonant sounds in nearby words.",
                "Which sounds repeat in alliteration?",
                ["initial", "consonant"],
            ),
            (
                "Density",
                "Density equals mass divided by volume.",
                "How is density calculated from mass and volume?",
                ["mass", "divid", "volume"],
            ),
            (
                "Erosion",
                "Erosion transports weathered material by water, wind or ice.",
                "Which agents transport material during erosion?",
                ["water", "wind", "ice"],
            ),
            (
                "Probability",
                "The probability of an impossible event is zero.",
                "What is the probability of an impossible event?",
                ["zero"],
            ),
            (
                "Index",
                "A database index speeds up lookups at the cost of extra storage.",
                "What is the storage tradeoff of a database index?",
                ["lookup", "storage"],
            ),
            (
                "Catalyst",
                "A catalyst speeds up a reaction by lowering its activation energy.",
                "How does a catalyst speed up a reaction?",
                ["lower", "activation"],
            ),
            (
                "Quorum",
                "A quorum is the minimum number of members required for a valid meeting.",
                "What is a quorum?",
                ["minimum", "members"],
            ),
            (
                "Diffusion",
                "Diffusion moves particles from higher to lower concentration.",
                "Which direction do particles move during diffusion?",
                ["higher", "lower"],
            ),
        ]
    )


def pdf(i):
    b = io.BytesIO()
    c = Canvas(b, invariant=True)
    for text in [cases[(i + 3) % (10 if i < 10 else len(cases))][1], cases[i][1]]:
        c.drawString(42, 710, text)
        c.showPage()
    c.save()
    return b.getvalue()


def run():
    from server.db import engine, migrate
    from server.evidence import REFUSAL
    from server.main import app
    from server.worker import work

    if os.getenv("EXPERIMENT") in ("baseline", "prompt"):
        from server import chat

        chat.show_related = False
        if os.getenv("EXPERIMENT") == "prompt":
            chat.answer_policy += Path("evaluation/trial-prompt.txt").read_text()
    migrate()
    users = []
    rows = []

    def ok(r):
        r.raise_for_status()
        return r.json()

    try:
        for i, (term, sentence, question, _) in enumerate(cases):
            c = TestClient(
                app,
                client=(f"192.0.2.{i + 1}", 50000)
                if len(cases) > 10
                else ("testclient", 50000),
                base_url="http://testserver/api/v1/",
                headers={"X-Lens": "1"},
            )
            ok(
                c.post(
                    "session",
                    json={
                        "email": f"sim{i}@example.com",
                        "password": secrets.token_urlsafe(16),
                        "signup": True,
                    },
                )
            )
            w = ok(c.post("spaces", json={"name": term}))
            root = f"spaces/{w}/"
            sid = ok(
                c.post(
                    root + "files",
                    files={"file": ("lesson.pdf", pdf(i), "application/pdf")},
                )
            )
            users.append((c, root, sid))
            rows.append(
                dict(case=i + 1, subject=term, question=question, expected=sentence)
            )
        for i in range(len(users)):
            assert work()
        for i, (c, root, sid) in enumerate(users):
            row = rows[i]
            row["ready"] = ok(c.get("me"))["sources"][0]["status"] == "Ready"
            _, other, f = users[(i + 1) % len(users)]
            row["denials"] = [
                c.get(path).status_code
                for path in [
                    other + "items",
                    "files/" + f,
                    "files/" + f + "/text",
                    "admin",
                ]
            ]
        barrier = threading.Barrier(len(users))

        def answer(i):
            c, root, sid = users[i]

            def ask(question):
                r = c.post(
                    root + "chat", json={"question": question, "selected": [sid]}
                )
                r.raise_for_status()
                events = [json.loads(x) for x in r.text.splitlines()]
                assert events[-1].get("done"), events[-1]
                return "".join(e.get("token", "") for e in events)

            row = rows[i]
            barrier.wait(timeout=15)
            start = time.monotonic()
            try:
                body = ask(row["question"])
                row["seconds"] = round(time.monotonic() - start, 2)
                row["answer"] = body
                saved = ok(c.get(root + "items"))[0]
                refs = saved["refs"]
                row["passages"] = [
                    {
                        "page": ref["loc"].get("page"),
                        "own_file": ref["sid"] == sid,
                        "text": ref["text"],
                    }
                    for ref in refs
                ]
                row["related_page_2"] = bool(
                    saved["payload"].get("related")
                    and refs
                    and refs[0]["loc"].get("page") == 2
                    and refs[0]["sid"] == sid
                    and row["expected"] in refs[0]["text"]
                )
                indexes = [int(v) for v in re.findall(r"\[(\d+)\]", body)]
                row["page_2"] = bool(indexes) and all(
                    0 < n <= len(refs)
                    and refs[n - 1]["loc"].get("page") == 2
                    and refs[n - 1]["sid"] == sid
                    for n in indexes
                )
                row["match"] = all(x in body.casefold() for x in cases[i][3])
                row["refused_unknown"] = ask("Explain photosynthesis.") == REFUSAL
                if os.getenv("CHECK_NEAR_MISSES") == "1":
                    prompt = [
                        "In what year was {topic} first documented?",
                        "Which scientist discovered {topic}?",
                        "Which textbook introduced {topic}?",
                    ][i % 3]
                    row["unsupported_question"] = prompt.format(
                        topic=row["subject"].lower()
                    )
                    row["unsupported_response"] = ask(row["unsupported_question"])
                    row["refused_related"] = row["unsupported_response"] == REFUSAL
            except Exception as exc:
                row["error"] = type(exc).__name__

        with ThreadPoolExecutor(max_workers=len(users)) as pool:
            list(pool.map(answer, range(len(users))))
        for i, (c, root, sid) in enumerate(users):
            row = rows[i]
            try:
                q = ok(
                    c.post(
                        root + "study",
                        json={
                            "topic": row["subject"],
                            "selected": [sid],
                            "count": 1,
                            "kind": "Quiz",
                        },
                    )
                )
                payload = next(
                    x["payload"] for x in ok(c.get(root + "items")) if x["id"] == q
                )
                assert "answer" not in payload["questions"][0]
                result = ok(
                    c.post(f"items/{q}/submit", json=["intentionally incorrect"])
                )
                row["grading"] = result["score"] == 0
                card = ok(
                    c.post(
                        root + "cards",
                        json={"front": row["question"], "back": row["expected"]},
                    )
                )
                ok(c.post(f"items/{card}/review?rating=Good"))
                ok(c.put(root + "topics", json=[row["subject"]]))
                plan = dict(
                    exam=str(dt.date.today() + dt.timedelta(days=5)),
                    hours=1,
                    start="09:00",
                    pause=10,
                )
                row["blocks"] = ok(c.post(root + "plan", json=plan))
                row["review"] = (
                    next(
                        x["payload"]
                        for x in ok(c.get(root + "items"))
                        if x["id"] == card
                    )["due"]
                    > time.time()
                )
            except Exception as exc:
                row["study_error"] = type(exc).__name__
            print(row, flush=True)
        return rows
    finally:
        for c, _, _ in users:
            c.close()
        engine.dispose()


if __name__ == "__main__":
    for var in ("CHAT_URL", "EMBED_URL", "OLLAMA_URL"):
        if os.getenv(var) and urlparse(os.getenv(var)).hostname not in (
            "localhost",
            "127.0.0.1",
        ):
            raise SystemExit("Use local models")
    for var in (
        "DATABASE_URL",
        "SUPABASE_URL",
        "STORAGE_BUCKET",
        "API_KEY",
        "LOCAL_ADMIN",
        "PRODUCTION",
    ):
        os.environ.pop(var, None)
    with tempfile.TemporaryDirectory() as folder:
        os.environ.update(
            PYTHON_DOTENV_DISABLED="1",
            DATA_DIR=folder,
            TUNNEL_PILOT="1",
            BUFFER_CHAT="1",
            CLOUD="0",
        )
        result = run()
        Path("evaluation/latest.json").write_text(
            json.dumps(result, indent=2) + "\n", encoding="utf8"
        )
