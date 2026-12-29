import os
import time
import uuid
from pathlib import Path

import sqlalchemy as s
from dotenv import load_dotenv
from pgvector.sqlalchemy import Vector

load_dotenv()
env = os.getenv
root = Path(env("DATA_DIR", "data")).resolve()
root.mkdir(exist_ok=True, parents=True)
engine = s.create_engine(
    env("DATABASE_URL", "sqlite:///" + str(root / "app.db")), pool_pre_ping=True
)
pg = engine.dialect.name == "postgresql"
if not pg:

    @s.event.listens_for(engine, "connect")
    def fk(db, _):
        db.execute("pragma foreign_keys=ON")
        db.execute("pragma busy_timeout=10000")


meta = s.MetaData()


def uid():
    return uuid.uuid4().hex


def table(name, *fields):
    return s.Table(
        name,
        meta,
        s.Column("id", s.String, primary_key=True, default=uid),
        s.Column("created", s.Float, default=time.time, index=True),
        *fields,
    )


def col(n, t=s.String, default=""):
    return s.Column(n, t, default=default, nullable=False)


def ref(n, t):
    return s.Column(
        n,
        s.String,
        s.ForeignKey(t + ".id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )


def user():
    return ref("owner", "profiles")


def space():
    return ref("wid", "workspaces")


plans = s.Table(
    "plans",
    meta,
    s.Column("id", s.String, primary_key=True),
    *[
        col(k, s.Integer, 0)
        for k in ("spaces", "mb", "asks", "minutes", "quizzes", "price")
    ],
)
users = table(
    "profiles",
    s.Column("email", s.String, unique=True),
    col("password"),
    col("plan", default="Free"),
    col("consent", s.Boolean, False),
    col("goal"),
)
sessions = table("sessions", user(), col("expires", s.Float, 0))
spaces = table(
    "workspaces",
    user(),
    col("name"),
    col("subject"),
    col("description"),
    col("exam"),
    col("icon", default="Book"),
    col("color", default="#5146df"),
    col("pinned", s.Boolean, False),
    col("archived", s.Boolean, False),
)
sources = table(
    "sources",
    space(),
    col("name"),
    col("ext"),
    col("kind"),
    col("digest"),
    col("size", s.BigInteger, 0),
    col("status", default="Queued"),
    col("error"),
    col("updated", s.Float, time.time),
    col("seconds", s.Float, 0),
    s.UniqueConstraint("wid", "digest"),
)
chunks = table(
    "chunks",
    ref("sid", "sources"),
    col("seq", s.Integer, 0),
    col("body"),
    col("loc", s.JSON, dict),
    col("model"),
    s.Column("embedding", s.JSON().with_variant(Vector(384), "postgresql")),
)
threads = table(
    "conversations", space(), user(), col("title"), col("pinned", s.Boolean, False)
)
items = table(
    "items",
    space(),
    user(),
    col("kind"),
    col("title"),
    col("body"),
    col("payload", s.JSON, dict),
    col("refs", s.JSON, list),
    col("saved", s.Boolean, False),
    col("vote", s.Integer, 0),
    s.Column("thread", s.String, s.ForeignKey("conversations.id", ondelete="CASCADE")),
)
events = table("events", user(), col("name"), col("target"), col("value", s.Float, 0))
feedback = table(
    "feedback", user(), col("category"), col("body"), col("status", default="New")
)
members = table(
    "members",
    space(),
    col("email"),
    col("role"),
    col("accepted", s.Boolean, False),
    s.UniqueConstraint("wid", "email"),
)


def one(c, t, *conds):
    r = c.execute(s.select(t).where(*conds)).mappings().first()
    return dict(r) if r else None


def rows(c, t, *conds):
    return [
        dict(r)
        for r in c.execute(
            s.select(t).where(*conds).order_by(t.c.created.desc())
        ).mappings()
    ]


def add(c, t, **data):
    return c.execute(t.insert().values(**data)).inserted_primary_key[0]


def track(c, u, name, target="", value=0):
    add(c, events, owner=u, name=name, target=target, value=value)


def migrate():
    with engine.begin() as c:
        if pg:
            c.exec_driver_sql("CREATE EXTENSION IF NOT EXISTS vector")
        meta.create_all(c)
        if pg:
            for table_name in meta.tables:
                c.exec_driver_sql(
                    f'ALTER TABLE "{table_name}" ENABLE ROW LEVEL SECURITY'
                )
        if pg:
            c.exec_driver_sql(
                "CREATE INDEX IF NOT EXISTS semantic ON chunks USING hnsw (embedding vector_cosine_ops)"
            )
        for name, limit, mb, asks, mins, q, price in [
            ("Free", 3, 200, 10, 30, 3, 0),
            ("Student Pro", 20, 5120, 100, 600, 30, 149),
            ("Group", 50, 20480, 300, 1200, 100, 499),
        ]:
            if not one(c, plans, plans.c.id == name):
                add(
                    c,
                    plans,
                    id=name,
                    spaces=limit,
                    mb=mb,
                    asks=asks,
                    minutes=mins,
                    quizzes=q,
                    price=price,
                )


if __name__ == "__main__":
    migrate()
