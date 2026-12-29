import io
import os
import tempfile
from pathlib import Path

import dotenv

dotenv.load_dotenv = lambda *args, **kwargs: False
testdir = tempfile.TemporaryDirectory()
os.environ["DATA_DIR"] = testdir.name
os.environ["LOCAL_ADMIN"] = "admin@example.com"
for k in ("SUPABASE_URL", "DATABASE_URL", "PRODUCTION", "STORAGE_BUCKET"):
    os.environ.pop(k, None)
from fastapi.testclient import TestClient
from reportlab.pdfgen.canvas import Canvas

from . import chat, study, worker
from .db import chunks, engine, migrate, s
from .main import app, hits
from .worker import work


def setup_function():
    hits.clear()


def client(email):
    c = TestClient(app, base_url="http://testserver/api/v1/", headers={"x-lens": "1"})
    d = dict(email=email, password="testing123")
    assert c.post("session", json=dict(**d, signup=True)).is_success
    c.delete("session")
    assert c.get("me").status_code == 401
    assert c.post("session", json=d).is_success
    return c


def pdf():
    b = io.BytesIO()
    p = Canvas(b)
    p.drawString(60, 720, "Operating systems and resource management")
    p.showPage()
    p.drawString(
        60,
        720,
        "Deadlock is a state where processes wait indefinitely for resources held by each other.",
    )
    p.save()
    return b.getvalue()


def teardown_module():
    engine.dispose()


def test_flow(monkeypatch):
    migrate()
    live = os.getenv("LIVE_VIDEO")
    if not live:

        def embed(texts):
            return iter([[1.0] + [0.0] * 383 for _ in texts])

        monkeypatch.setattr(worker, "create_embedding", embed)
        monkeypatch.setattr(chat, "create_embedding", embed)
        monkeypatch.setattr(
            chat, "generate", lambda *_: iter(["Processes wait indefinitely [2]"])
        )
        monkeypatch.setattr(study, "generate", chat.generate)
    a = client("admin@example.com")
    b = client("second@example.com")
    w = a.post("spaces", json={"name": "Operating Systems"}).json()
    path = "spaces/" + w + "/"

    def upload(name, data, kind="Notes"):
        r = a.post(
            path + "files",
            params={"kind": kind},
            files={"file": (name, data, "application/octet-stream")},
        )
        assert r.is_success, r.text
        assert work()
        f = a.get("me").json()["sources"][0]
        assert f["status"] == "Ready", f
        return r.json()

    sid = upload("notes.pdf", pdf())
    selected = [sid]
    if live:
        video = upload("lecture.mp4", Path(live).read_bytes())
        selected.append(video)
        assert (
            a.get("files/" + video, headers={"Range": "bytes=0-99"}).status_code == 206
        )
    assert b.get("files/" + sid).status_code == 404
    assert b.get(path + "items").status_code == 404
    assert b.delete("files/" + sid).status_code == 404
    d = dict(question="What is deadlock?", selected=selected)
    assert b.post(path + "chat", json=d).status_code == 404
    assert a.post(path + "chat", json=dict(d, selected=["bad"])).status_code == 404
    r = a.post(path + "chat", json=d)
    assert '"done": true' in r.text, r.text
    if os.getenv("BUFFER_CHAT") == "1":
        assert int(r.headers["content-length"]) == len(r.content)
    m = a.get(path + "items").json()[0]
    print(m["body"], [x["loc"] for x in m["refs"]])
    assert any(x["loc"].get("page") == 2 for x in m["refs"])
    if live:
        assert any("start" in x["loc"] for x in m["refs"])
    assert a.get("me").json()["threads"][0]["id"] == m["thread"]
    params = dict(topic="deadlock", selected=selected, count=1)
    for kind in ("Notes", "Quiz", "Card"):
        r = a.post(path + "study", json=dict(**params, kind=kind))
        assert r.is_success, r.text
        row = a.get(path + "items").json()[0]
        assert row["kind"] == kind
        if kind == "Quiz":
            q = row["payload"]["questions"][0]
            assert "answer" not in q
            uri = "items/" + row["id"] + "/submit"
            assert b.post(uri, json=[""]).status_code == 404
            assert "score" in a.post(uri, json=[q["options"][0]]).json()
        if kind == "Card":
            assert a.post("items/" + row["id"] + "/review?rating=Good").is_success
    import datetime as dt

    upload("syllabus.txt", b"Unit 1: Deadlock\nScheduling", "Syllabus")
    for year in [2023, 2024]:
        upload(
            str(year) + ".txt",
            f"Q1. Explain deadlock ({year}) 5 marks".encode(),
            "Past paper",
        )
    data = a.get(path + "exam").json()
    assert data["topics"][0]["papers"] == 2 and data["readiness"] is None
    plan = dict(
        exam=str(dt.date.today() + dt.timedelta(days=3)),
        hours=1,
        start="09:00",
        pause=10,
    )
    assert a.post(path + "plan", json=plan).json() in (2, 3)
    task = next(m for m in a.get(path + "items").json() if m["kind"] == "Task")
    assert a.put(
        "tasks/" + task["id"], params=dict(date=task["body"], done=True)
    ).is_success
    assert a.put("items/" + m["id"], json={"click": True}).is_success
    assert a.post("feedback", json={"category": "Bug", "body": "Test"}).is_success
    assert b.get("admin").status_code == 403
    stats = a.get("admin").json()
    assert stats["metrics"]["Weekly successful learning sessions"] == 1
    assert len(stats["feedback"]) == 1
    invite = a.post(
        path + "members", json={"role": "Viewer", "email": "second@example.com"}
    ).json()
    assert b.post("accept/" + invite, json={}).is_success
    assert b.get("files/" + sid).is_success
    assert not b.get(path + "items").json()
    assert b.delete("files/" + sid).status_code == 404
    assert a.delete("members/" + invite).is_success
    assert b.get("files/" + sid).status_code == 404
    assert a.delete("files/" + sid).is_success
    assert a.get("files/" + sid).status_code == 404
    assert all(
        r.get("sid") != sid
        for item in a.get(path + "items").json()
        for r in item["refs"]
    )
    with engine.connect() as c:
        assert not c.scalar(
            s.select(s.func.count()).select_from(chunks).where(chunks.c.sid == sid)
        )


def test_chunking_and_locations():
    parts = list(worker.split("A phrase on locking. " * 100))
    assert len(parts) > 1 and all(len(x) <= 600 for x in parts)
    assert parts[-1].endswith("locking.")


def test_invalid_and_failed_processing(monkeypatch):
    migrate()
    c = client("invalid@example.com")
    w = c.post("spaces", json={"name": "Security"}).json()
    path = "spaces/" + w + "/files"
    assert (
        c.post(
            path, files={"file": ("spoof.pdf", b"bad", "application/pdf")}
        ).status_code
        == 415
    )
    files = {"file": ("x.txt", b"Something important", "text/plain")}
    key = c.post(path, files=files).json()
    assert c.post(path, files=files).status_code == 409

    def failed(texts):
        raise RuntimeError("Private error message")

    monkeypatch.setattr(worker, "create_embedding", failed)
    assert work()
    f = c.get("me").json()["sources"][0]
    assert f["status"] == "Failed" and "Private" not in f["error"]
    assert c.put("files/" + key, json={"retry": True}).is_success
    assert c.delete("spaces/" + w).is_success
    assert not work()


def test_schedule_bounds():
    import datetime as dt

    from .exam import Plan, schedule

    d = Plan(
        exam=dt.date.today() + dt.timedelta(days=1), hours=2, start="08:00", pause=10
    )
    tasks = schedule(
        [dict(name="Queues", refs=[])],
        d,
        dt.datetime.combine(dt.date.today(), dt.time(7, 0)),
    )
    assert tasks
    assert sum(t["payload"]["minutes"] for t in tasks) + 10 * (len(tasks) - 1) <= 120


def test_invalid_question():
    import pytest

    with pytest.raises(ValueError):
        study.Question(
            question="Choose one",
            options=["a", "a"],
            answer="b",
            explanation="bad",
            source=1,
        )


def test_workspace_lifecycle_and_session():
    migrate()
    c = client("manage@example.com")
    w = c.post("spaces", json={"name": "Math"}).json()
    assert c.post("spaces", json={"name": "  "}).status_code == 422
    for archived in (True, False):
        assert c.put(
            "spaces/" + w,
            json={
                "name": "Discrete math",
                "pinned": True,
                "archived": archived,
                "description": "Sets",
            },
        ).is_success
        entry = c.get("me").json()["spaces"][0]
        assert (
            entry["archived"] == archived
            and entry["name"] == "Discrete math"
            and entry["pinned"]
        )
    assert c.delete("spaces/" + w).is_success
    assert c.get("me").json()["spaces"] == []
    assert c.delete("me").is_success
    assert c.get("me").status_code == 401


def test_scheduling_clock():
    import datetime as dt

    from .exam import Plan, schedule

    now = dt.datetime(2026, 9, 1, 15)
    slots = schedule(
        [{"name": "Basics", "refs": []}],
        Plan(exam="2026-09-03", hours=1, start="09:00", pause=10),
        now,
    )
    assert len(slots) == 1 and slots[0]["body"] == "2026-09-02"


def test_card_intervals_and_bookmarks():
    migrate()
    c = client("cards@example.com")
    url = "spaces/" + c.post("spaces", json={"name": "cards"}).json() + "/"
    assert c.post(url + "cards", json={"front": 5, "back": "test"}).status_code == 422
    card = c.post(
        url + "cards",
        json={"front": "What is a lock?", "back": "Synchronization primitive"},
    ).json()
    assert c.put(
        "items/" + card, json={"saved": True, "title": "Define lock"}
    ).is_success
    for rating, days in [("Again", 0), ("Good", 2), ("Easy", 8), ("Hard", 9)]:
        assert c.post("items/" + card + "/review?rating=" + rating).is_success
        row = c.get(url + "items").json()[0]
        assert (
            row["payload"]["days"] == days
            and row["saved"]
            and row["title"] == "Define lock"
        )
    assert c.delete("records/item/" + card).is_success
    assert c.get(url + "items").json() == []


def test_measurement():
    from .product import summarize

    now = 2000000000
    data = [
        dict(owner=u, created=now - 100 + i, name=n, target="z", value=1)
        for i, (u, n) in enumerate(
            [
                ("worker", "source_ready"),
                ("a", "answer_generated"),
                ("a", "citation_clicked"),
                ("a", "answer_marked_helpful"),
                ("a", "answer_marked_unhelpful"),
                ("a", "study_requested"),
            ]
        )
    ]
    result = summarize(data, [dict(id="a", created=now - 120)], 7, now)["metrics"]
    assert result["DAU"] == 1 and result["Weekly successful learning sessions"] == 1
    assert (
        result["Helpful votes"] == "0.0%" and result["Questions per active user"] == 0
    )


def test_claim_validation():
    from .evidence import REFUSAL, relevant, supported

    refs = [
        {"text": "A deadlock is indefinite waiting."},
        {"text": "A mutex provides mutual exclusion."},
    ]
    assert not relevant("What is the capital of Spain?", refs)
    assert supported("[1] Spain's capital is Madrid.", refs) == REFUSAL
    assert (
        supported("A mutex provides mutual exclusion. [25]", refs)
        == "A mutex provides mutual exclusion. [2]"
    )


def test_retrieval_and_source_filtering(monkeypatch):
    import json

    from .chat import Ask, retrieve
    from .db import one, users

    migrate()
    live = os.getenv("LIVE_VIDEO")
    if not live:

        def embed(texts):
            return iter([[1.0] + [0.0] * 383 for _ in texts])

        monkeypatch.setattr(chat, "create_embedding", embed)
        monkeypatch.setattr(worker, "create_embedding", embed)
    c = client("retrieval@example.com")
    w = c.post("spaces", json=dict(name="Computer science")).json()
    url = "spaces/" + w + "/"
    corpus = [
        (
            "Deadlock",
            "Deadlock means processes wait indefinitely on one another for resources.",
        ),
        ("Paging", "Paging divides memory into fixed size blocks called pages."),
        (
            "Semaphore",
            "A semaphore is a counter controlling concurrent access to a shared resource.",
        ),
        ("Recursion", "Recursion occurs when a function calls itself."),
        ("Sorting", "Merge sort divides the array and merges sorted halves."),
        ("Trees", "A binary tree has at most two children per node."),
        ("Network", "TCP provides reliable delivery of packets between endpoints."),
        ("Database", "An index improves lookup speed for database records."),
    ]
    ids = []
    for name, body in corpus:
        r = c.post(
            url + "files", files={"file": (name + ".txt", body.encode(), "text/plain")}
        )
        assert r.is_success
        ids.append(r.json())
        assert work()
    questions = [
        "What is deadlock?",
        "How does paging work?",
        "What is a semaphore?",
        "When does recursion occur?",
        "How does merge sort work?",
        "How many children can a binary tree have?",
        "What does TCP provide?",
        "What improves database lookup speed?",
    ]
    with engine.begin() as conn:
        u = one(conn, users, users.c.email == "retrieval@example.com")
        ranks = []
        for index, question in enumerate(questions):
            selection = Ask(question=question, selected=ids)
            found = [r["sid"] for r in retrieve(conn, u, w, selection, question)]
            ranks.append(found.index(ids[index]) + 1 if ids[index] in found else None)
        print("Retrieval ranks", ranks)
        assert sum(r == 1 for r in ranks) >= 6
        limited = Ask(question="deadlock", selected=ids[1:2])
        assert [r["sid"] for r in retrieve(conn, u, w, limited, "deadlock")] == [ids[1]]
        assert (
            len(
                conn.execute(
                    s.select(chunks.c.embedding).where(chunks.c.sid == ids[0])
                ).scalar_one()
            )
            == 384
        )
    for question in ("What is the capital of Spain?", "Which planets have rings?"):
        response = c.post(url + "chat", json=dict(question=question, selected=ids))
        assert json.loads(response.text.splitlines()[-1])["done"]
        answer = c.get(url + "items").json()[0]
        assert not answer["refs"] and "sufficient information" in answer["body"]


def test_objective_grading():
    from .db import add, items

    migrate()
    c = client("scores@example.com")
    w = c.post("spaces", json=dict(name="Stats")).json()
    user = c.get("me").json()["id"]
    with engine.begin() as conn:
        k = add(
            conn,
            items,
            owner=user,
            wid=w,
            kind="Quiz",
            payload=dict(
                topic="Math",
                questions=[
                    dict(question="1+1", options=[], answer="2"),
                    dict(question="2+2", options=[], answer="4"),
                ],
            ),
        )
    path = "items/" + k + "/submit"
    assert c.post(path, json=["2"]).status_code == 422
    result = c.post(path, json=[" 2 ", "3"]).json()
    assert result["score"] == 50 and result["correct"] == 1
    assert c.post(path, json=["2", "4"]).status_code == 409


def test_office_metadata(tmp_path):
    import docx
    from pptx import Presentation

    d = docx.Document()
    d.add_heading("Concurrency", 1)
    d.add_paragraph("Threads share memory.")
    d.save(tmp_path / "test.docx")
    text, loc = list(worker.extract(tmp_path / "test.docx", "docx"))[1]
    assert "memory" in text and loc["section"] == "Concurrency" and "page" not in loc
    deck = Presentation()
    slide = deck.slides.add_slide(deck.slide_layouts[0])
    slide.shapes.title.text = "Semaphores"
    deck.save(tmp_path / "test.pptx")
    text, loc = list(worker.extract(tmp_path / "test.pptx", "pptx"))[0]
    assert "Semaphores" in text and loc["slide"] == 1


def test_throttle_and_validation():
    c = TestClient(app, base_url="http://testserver/api/v1/")
    assert c.post("session", json={}).status_code == 403
    for _ in range(20):
        assert c.post("session", json={}, headers={"x-lens": "1"}).status_code == 422
    assert c.post("session", json={}, headers={"x-lens": "1"}).status_code == 429
    assert c.delete("session", headers={"x-lens": "1"}).is_success


def test_quiz_schema_retry(monkeypatch):
    import json

    calls = []

    def mock(system, prompt, schema):
        calls.append(schema)
        if len(calls) == 1:
            yield '{"questions":[]}'
        else:
            yield json.dumps(
                {"distractors": ["race", "condition", "wakeup"], "answer": "race"}
            )

    monkeypatch.setattr(study, "generate", mock)
    refs = [
        dict(text="Deadlock occurs when processes wait indefinitely for resources.")
    ]
    d = study.Study(kind="Quiz", selected=[], mode="MCQ", topic="Deadlock", count=1)
    result = study.make_questions(d, refs)
    assert (
        len(calls) == 2
        and result[0]["answer"] == "Deadlock"
        and "race" in result[0]["options"]
    )
    q = study.make_questions(d.model_copy(update={"mode": "True or false"}), refs)[0]
    assert (q["answer"] == "True") == q["question"].endswith(refs[0]["text"])


def test_limits_and_error_handling():
    migrate()
    c = client("quota@example.com")
    for n in range(3):
        assert c.post("spaces", json={"name": str(n)}).is_success
    assert c.post("spaces", json={"name": "over"}).status_code == 409
    key = c.get("me").json()["spaces"][0]["id"]
    assert (
        c.post(
            "spaces/" + key + "/files",
            files={"file": ("bad.docx", b"PKbad", "application/octet-stream")},
        ).status_code
        == 415
    )
    assert (
        c.post(
            "spaces/" + key + "/chat", json={"question": "   ", "selected": []}
        ).status_code
        == 422
    )


def test_pilot_gate(monkeypatch):
    from . import auth

    monkeypatch.setattr(auth, "secure", True)
    monkeypatch.delenv("PILOT_EMAILS", raising=False)
    assert not auth.permitted("visitor@example.com")
    monkeypatch.setenv("PILOT_EMAILS", "Student@example.com, admin@example.com")
    assert auth.permitted("student@example.com")
    assert not auth.permitted("visitor@example.com")


def test_session_expiry_and_identity(monkeypatch):
    from .db import sessions

    migrate()
    c = client("expiry@example.com")
    profile = c.get("me").json()
    assert not profile["admin"]
    with engine.begin() as conn:
        conn.execute(
            sessions.update().where(sessions.c.owner == profile["id"]).values(expires=0)
        )
    assert c.get("me").status_code == 401


def test_tunnel_surface(monkeypatch):
    monkeypatch.setenv("TUNNEL_PILOT", "1")
    migrate()
    c = TestClient(app)
    for path in ("/", "/openapi.json", "/docs", "/redoc"):
        assert c.get(path).status_code == 404
    assert c.get("/api/v1/config").json()["invite_only"]
    assert c.get("/api/v1/me").status_code == 401
    assert c.get("/api/v1/spaces/unknown/items").status_code == 401


def test_organizer_requires_exact_hosted_id(monkeypatch):
    from . import auth

    monkeypatch.setattr(auth, "sup", "https://example.supabase.co")
    monkeypatch.setenv("ADMIN_IDS", "abc-123")
    monkeypatch.setenv("LOCAL_ADMIN", "owner@example.com")
    assert auth.admin({"id": "abc-123", "email": "owner@example.com"})
    assert not auth.admin({"id": "abc", "email": "owner@example.com"})
    assert not auth.admin({"id": "other", "email": "visitor@example.com"})


def test_claim_direction_polarity_and_numbers():
    from .evidence import REFUSAL, supported

    for claim, source in [
        ("Lions chase deer.", "Deer chase lions."),
        ("Profit is 5%.", "Profit is -5%."),
        ("The sample is 1.2 grams.", "The sample is 1.20 grams."),
        ("Ice melts.", "Ice does not melt. Wax melts."),
        ("The rate increases.", "The rate never increases."),
        ("Water is solid.", "Water is liquid. Iron is solid."),
    ]:
        assert supported(claim, [{"text": source}]) == REFUSAL
        assert supported(claim, [{"text": source}, {"text": claim}]) == claim + " [2]"


def test_excerpt_requires_subject_and_qualifiers():
    from .evidence import related_match

    assert related_match(
        "How do I find velocity?", "Velocity equals displacement over time."
    )
    assert not related_match("How do I calculate revenue?", "A market has buyers.")
    assert not related_match("How do I calculate?", "Calculate revenue.")
    assert not related_match(
        "Find the velocity of sound", "Velocity equals displacement over time."
    )


def test_topic_overlap_is_not_an_attribution():
    from .evidence import REFUSAL, relevant, supported

    question = "Who invented the amber engine?"
    refs = [
        {"text": "The amber engine burns steam."},
        {"text": "Mira invented the amber engine in 1889."},
    ]
    assert not relevant(question, refs[:1])
    assert relevant(question, refs)
    assert supported(refs[0]["text"], refs, question) == REFUSAL
    assert supported(refs[1]["text"], refs, question).endswith("[2]")
    assert not relevant(
        "In which year was the amber engine invented?",
        [{"text": "Mira invented the amber engine."}],
    )
    assert not relevant(question, [{"text": "Mira invented the blue radio."}])
    assert relevant("How does the amber engine work?", refs[:1])


def test_bad_vectors_are_rejected(monkeypatch):
    import pytest

    from . import models

    monkeypatch.setenv("EMBED_URL", "http://localhost:18552/v1/embeddings")
    for value in [0, float("nan"), float("inf")]:

        class Response:
            def raise_for_status(self):
                pass

            def json(self):
                return {"data": [{"embedding": [value] * 384}]}

        monkeypatch.setattr(models.httpx, "post", lambda *args, **kwargs: Response())
        with pytest.raises(ValueError, match="finite"):
            list(models.create_embedding(["test"]))


def test_repeated_answer_sentences():
    from .evidence import supported

    answer = "Processes wait indefinitely."
    assert supported(answer + " " + answer, [{"text": answer}]) == answer + " [1]"


def test_notes_rebuild_citations_and_warn_on_transcripts():
    from .evidence import checked_notes

    refs = [{"text": "Processes wait indefinitely.", "loc": {"start": 2}}]
    note = checked_notes(
        "Processes wait indefinitely. [7] Processes wait indefinitely. Invented statistic 42.",
        refs,
    )
    assert note.count("Processes wait indefinitely.") == 1
    assert "[1]" in note and "42" not in note and "[7]" not in note
    assert "recording" in note


def test_first_student_requires_confirmed_approved_identity(monkeypatch):
    import httpx

    from . import auth

    migrate()
    monkeypatch.setattr(auth, "secure", True)
    monkeypatch.setattr(auth, "sup", "https://example.supabase.co")
    monkeypatch.setenv("FIRST_STUDENT_ID", "seat")
    monkeypatch.setenv("PILOT_EMAILS", "organizer@example.com")
    monkeypatch.setenv("ADMIN_IDS", "owner")
    profile = {
        "id": "seat",
        "email": "applicant@example.com",
        "user_metadata": {"pilot_approved": True},
        "app_metadata": {},
    }
    monkeypatch.setattr(
        httpx, "get", lambda *args, **kw: httpx.Response(200, json=profile)
    )
    c = TestClient(app, base_url="https://testserver/api/v1/", headers={"x-lens": "1"})
    assert c.post("exchange").status_code == 401
    profile["email_confirmed_at"] = "today"
    assert c.post("exchange").status_code == 403
    profile["app_metadata"]["pilot_approved"] = True
    profile["id"] = "unapproved"
    assert c.post("exchange").status_code == 403
    profile["id"] = "seat"
    assert c.post("exchange").status_code == 200
    assert not c.get("me").json()["admin"]
    assert c.get("admin").status_code == 403
    monkeypatch.delenv("FIRST_STUDENT_ID")
    assert c.get("me").status_code == 403


def test_related_excerpt_after_refusal(monkeypatch):
    migrate()

    def embed(texts):
        return iter([[1.0] + [0.0] * 383 for _ in texts])

    monkeypatch.setattr(worker, "create_embedding", embed)
    monkeypatch.setattr(chat, "create_embedding", embed)
    monkeypatch.setattr(chat, "generate", lambda *_: iter(["INSUFFICIENT"]))
    with client("excerpt@example.com") as c:
        w = c.post("spaces", json={"name": "Hardware"}).json()
        base = f"spaces/{w}/"
        text = b"A cache stores frequently requested data to reduce access time."
        sid = c.post(
            base + "files", files={"file": ("cache.txt", text, "text/plain")}
        ).json()
        assert work()
        c.post(
            base + "chat", json={"question": "Why use a cache?", "selected": [sid]}
        ).raise_for_status()
        item = c.get(base + "items").json()[0]
        assert item["payload"]["related"] and "related passage" in item["body"]
        assert len(item["refs"]) == 1 and item["refs"][0]["sid"] == sid
