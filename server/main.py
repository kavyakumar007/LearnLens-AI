import collections
import logging
import time

import httpx
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from .auth import access, admin, api, current, purge, require
from .db import (
    add,
    engine,
    env,
    events,
    items,
    members,
    one,
    plans,
    rows,
    s,
    sources,
    spaces,
    threads,
    track,
    uid,
    users,
)

app = FastAPI(title="LearnLens AI")
origin = env("FRONTEND_ORIGIN", "").rstrip("/")
if env("PRODUCTION") == "1" and origin and not origin.startswith("https://"):
    raise RuntimeError("Set FRONTEND_ORIGIN to the exact HTTPS frontend origin")
hits = collections.defaultdict(list)


@app.exception_handler(httpx.HTTPError)
async def upstream(request, exc):
    return JSONResponse(
        {
            "detail": "Model or storage service unavailable. Check configuration and retry."
        },
        502,
    )


@app.middleware("http")
async def guard(request: Request, call_next):
    if env("TUNNEL_PILOT") == "1" and not request.url.path.startswith("/api/v1/"):
        return JSONResponse({"detail": "Not found"}, 404)
    rid = uid()
    size = request.headers.get("content-length", "0")
    if not size.isdigit() or int(size) > (int(env("MAX_MB", "200")) + 1) * 1048576:
        return JSONResponse({"detail": "Request too large"}, 413)
    if request.method not in ("GET", "HEAD") and request.headers.get("x-lens") != "1":
        return JSONResponse({"detail": "Missing application header"}, 403)
    if request.url.path.startswith("/api"):
        k = (
            request.client.host if request.client else "unknown",
            request.method == "POST"
            and request.url.path.endswith(("/session", "/exchange")),
        )
        now = time.time()
        hits[k] = [x for x in hits[k] if x > now - 60] + [now]
        if len(hits[k]) > (20 if k[1] else 250):
            return JSONResponse({"detail": "Try again in a minute"}, 429)
    if len(hits) > 5000:
        for address in list(hits):
            if not hits[address] or hits[address][-1] < time.time() - 60:
                hits.pop(address, None)
    r = await call_next(request)
    r.headers.update(
        {
            "X-Request-ID": rid,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
            "Referrer-Policy": "no-referrer",
        }
    )
    logging.info("request=%s status=%s", rid, r.status_code)
    return r


@api.get("/health")
def health():
    return {"ok": True}


@api.get("/ready")
def ready():
    with engine.connect() as c:
        c.execute(s.select(plans).limit(1))
    return health()


class Workspace(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=100)
    subject: str = Field("", max_length=140)
    description: str = Field("", max_length=4000)
    exam: str = ""
    color: str = "#5146df"
    icon: str = "Book"
    pinned: bool = False
    archived: bool = False


@api.post("/spaces")
def create(d: Workspace, u=Depends(current)):
    with engine.begin() as c:
        c.execute(s.select(users).where(users.c.id == u["id"]).with_for_update())
        limit = one(c, plans, plans.c.id == u["plan"])
        require(
            len(rows(c, spaces, spaces.c.owner == u["id"])) < limit["spaces"],
            "Workspace limit reached",
            409,
        )
        w = add(c, spaces, owner=u["id"], **d.model_dump())
        track(c, u["id"], "workspace_created", w)
        return w


@api.put("/spaces/{w}")
def edit(w: str, d: Workspace, u=Depends(current)):
    with engine.begin() as c:
        access(c, u, w, own=True)
        c.execute(spaces.update().where(spaces.c.id == w).values(**d.model_dump()))


@api.delete("/spaces/{w}")
def remove(w: str, u=Depends(current)):
    with engine.begin() as c:
        access(c, u, w, own=True)
        purge(c, w)


@api.get("/me")
def me(u=Depends(current)):
    with engine.begin() as c:
        id = u["id"]
        grants = rows(c, members, members.c.email == u["email"])
        ws = rows(
            c,
            spaces,
            s.or_(
                spaces.c.owner == id,
                spaces.c.id.in_([m["wid"] for m in grants if m["accepted"]]),
            ),
        )
        ids = [w["id"] for w in ws]
        activity = (
            c.execute(
                s.select(
                    items.c.wid,
                    items.c.title,
                    items.c.kind,
                    items.c.payload,
                    items.c.created,
                    items.c.saved,
                    s.case((items.c.kind == "Task", items.c.body), else_="").label(
                        "body"
                    ),
                )
                .where(items.c.wid.in_(ids), items.c.owner == id)
                .order_by(items.c.created.desc())
            )
            .mappings()
            .all()
        )
        scores = [
            m["payload"]["score"]
            for m in activity
            if m["kind"] == "Quiz" and "score" in m["payload"]
        ]
        return dict(
            stats=dict(
                due=sum(
                    m["kind"] == "Card" and m["payload"].get("due", 0) <= time.time()
                    for m in activity
                ),
                questions=sum(m["kind"] == "Answer" for m in activity),
                score=round(sum(scores) / len(scores)) if scores else None,
                tasks=sorted(
                    [
                        dict(date=m["body"], title=m["title"], wid=m["wid"])
                        for m in activity
                        if m["kind"] == "Task" and not m["payload"]["done"]
                    ],
                    key=lambda m: m["date"],
                )[:4],
            ),
            email=u["email"],
            id=id,
            admin=admin(u),
            goal=u["goal"],
            consent=u["consent"],
            plan=one(c, plans, plans.c.id == u["plan"]),
            spaces=ws,
            sources=rows(c, sources, sources.c.wid.in_(ids)),
            threads=rows(c, threads, threads.c.owner == id, threads.c.wid.in_(ids)),
            invitations=grants,
            usage=len(
                rows(
                    c,
                    events,
                    events.c.owner == id,
                    events.c.created >= int(time.time() / 86400) * 86400,
                    events.c.name.in_(["question_asked", "study_requested"]),
                )
            ),
        )


@api.put("/me")
def prefs(d: dict, u=Depends(current)):
    with engine.begin() as c:
        c.execute(
            users.update()
            .where(users.c.id == u["id"])
            .values(goal=str(d.get("goal", ""))[:300], consent=d.get("consent") is True)
        )
        if d.get("goal") and not u["goal"]:
            track(c, u["id"], "onboarding_completed")


@api.delete("/me")
def erase(u=Depends(current)):
    with engine.begin() as c:
        for w in rows(c, spaces, spaces.c.owner == u["id"]):
            purge(c, w["id"])
        c.execute(members.delete().where(members.c.email == u["email"]))
        c.execute(users.delete().where(users.c.id == u["id"]))


from . import chat, exam, files, product, study  # noqa: F401,E402

app.include_router(api)
if origin:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[origin],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "HEAD"],
        allow_headers=["X-Lens", "Content-Type", "Authorization", "Range"],
        expose_headers=[
            "Content-Range",
            "Content-Length",
            "Accept-Ranges",
            "X-Request-ID",
        ],
    )
