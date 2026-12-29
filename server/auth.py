import hashlib
import hmac
import re
import secrets
import time

import httpx
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field

from . import storage
from .db import (
    add,
    engine,
    env,
    one,
    rows,
    sessions,
    sources,
    spaces,
    track,
    users,
)

api = APIRouter(prefix="/api/v1")
sup = env("SUPABASE_URL", "").rstrip("/")
secure = env("PRODUCTION") == "1"
if secure and (not sup.startswith("https://") or not env("SUPABASE_ANON_KEY")):
    raise RuntimeError("Production requires Supabase Auth")


def require(test, msg="Not found", code=404):
    if not test:
        raise HTTPException(code, msg)


def permitted(email):
    allowed = {
        x.strip().casefold() for x in env("PILOT_EMAILS", "").split(",") if x.strip()
    }
    return email.casefold() in allowed if allowed else not secure


def student_seat(uid):
    return bool(secure and uid and uid == env("FIRST_STUDENT_ID"))


def admin(u):
    return bool(sup and u["id"] in env("ADMIN_IDS", "").split(",")) or (
        not sup and u["email"] == env("LOCAL_ADMIN")
    )


def key(token):
    return hashlib.sha256(token.encode()).hexdigest()


def current(request: Request):
    token = request.cookies.get("lens", "")
    with engine.begin() as c:
        row = one(
            c, sessions, sessions.c.id == key(token), sessions.c.expires > time.time()
        )
        require(row, "Please sign in", 401)
        u = one(c, users, users.c.id == row["owner"])
        require(
            not sup or permitted(u["email"]) or student_seat(u["id"]),
            "Pilot access required",
            403,
        )
        return u


class Credentials(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(min_length=8, max_length=256)
    signup: bool = False


def issue(c, response, id, ttl=604800):
    c.execute(sessions.delete().where(sessions.c.expires <= time.time()))
    token = secrets.token_urlsafe(32)
    add(c, sessions, id=key(token), owner=id, expires=time.time() + ttl)
    response.set_cookie(
        "lens",
        token,
        httponly=True,
        secure=secure,
        samesite="lax",
        max_age=ttl,
        path="/api",
    )
    return {"ok": True}


@api.get("/config")
def config():
    return dict(
        enrollment=bool(secure and env("FIRST_STUDENT_ID")),
        invite_only=env("TUNNEL_PILOT") == "1",
        url=sup,
        key=env("SUPABASE_ANON_KEY", ""),
        google=env("GOOGLE_AUTH") == "1",
        cloud=env("CLOUD") == "1",
        provider=env("LLM_MODEL", "llama3.2"),
    )


@api.post("/session")
def login(data: Credentials, response: Response):
    require(not sup)
    email = data.email.lower().strip()
    require(re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email), "Invalid email", 422)
    with engine.begin() as c:
        u = one(c, users, users.c.email == email)
        salt = u["password"][:32] if u else secrets.token_hex(16)
        digest = (
            salt
            + hashlib.scrypt(
                data.password.encode(),
                salt=salt.encode(),
                n=32768,
                r=8,
                p=1,
                maxmem=67108864,
            ).hex()
        )
        if data.signup:
            require(not u, "Account already exists", 409)
            id = add(c, users, email=email, password=digest)
            track(c, id, "signup_completed")
        else:
            require(
                u and hmac.compare_digest(digest, u["password"]),
                "Incorrect credentials",
                401,
            )
            id = u["id"]
        return issue(c, response, id)


@api.post("/exchange")
def exchange(request: Request, response: Response):
    require(sup)
    r = httpx.get(
        sup + "/auth/v1/user",
        headers={
            "apikey": env("SUPABASE_ANON_KEY"),
            "Authorization": request.headers.get("authorization", ""),
        },
    )
    require(
        r.is_success and r.json().get("email_confirmed_at"), "Verify email first", 401
    )
    d = r.json()
    with engine.begin() as c:
        existing = one(c, users, users.c.id == d["id"])
        email = d["email"].strip().lower()
        require(
            (
                d.get("app_metadata", {}).get("pilot_approved") is True
                if student_seat(d["id"])
                else permitted(email)
            ),
            "This pilot is invitation only. Contact the organizer.",
            403,
        )
        require(
            not existing or existing["email"] == email,
            "Email changed. Contact the workspace administrator to reverify access.",
            403,
        )
        require(
            existing or not one(c, users, users.c.email == email),
            "Use a separate database for hosted authentication",
            409,
        )
        if not existing:
            add(c, users, id=d["id"], email=d["email"].lower())
            track(c, d["id"], "signup_completed")
        c.execute(
            sessions.delete().where(
                sessions.c.id == key(request.cookies.get("lens", ""))
            )
        )
        return issue(c, response, d["id"], 3600)


@api.delete("/session")
def logout(request: Request, response: Response):
    with engine.begin() as c:
        c.execute(
            sessions.delete().where(
                sessions.c.id == key(request.cookies.get("lens", ""))
            )
        )
    response.delete_cookie("lens", path="/api")


def access(c, u, w, edit=False, own=False):
    a = one(c, spaces, spaces.c.id == w)
    require(a)
    if a["owner"] != u["id"]:
        from .db import members

        m = one(
            c,
            members,
            members.c.wid == w,
            members.c.email == u["email"],
            members.c.accepted,
        )
        require(m and not own and (not edit or m["role"] == "Editor"))
    return a


def purge(c, w):
    for f in rows(c, sources, sources.c.wid == w):
        storage.remove(f["id"])
    c.execute(spaces.delete().where(spaces.c.id == w))
