import hashlib
import json
import subprocess
import time
import zipfile
from pathlib import Path

from fastapi import Depends, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse

from . import storage
from .auth import access, api, current, require
from .db import (
    add,
    chunks,
    engine,
    env,
    events,
    items,
    one,
    plans,
    root,
    s,
    sources,
    spaces,
    track,
    uid,
    users,
)
from .worker import media

signatures = {
    "pdf": [b"%PDF-"],
    "docx": [b"PK"],
    "pptx": [b"PK"],
    "png": [b"\x89PNG"],
    "jpg": [b"\xff\xd8"],
    "jpeg": [b"\xff\xd8"],
    "wav": [b"RIFF"],
    "mp3": [b"ID3", b"\xff"],
    "webm": [b"\x1aE\xdf\xa3"],
    "mkv": [b"\x1aE\xdf\xa3"],
}


def total(c, col, *conds):
    return c.scalar(s.select(s.func.sum(col)).where(*conds)) or 0


@api.post("/spaces/{w}/files")
def upload(w: str, file: UploadFile, kind: str = "Notes", u=Depends(current)):
    name = Path(file.filename or "").name[:180]
    ext = Path(name).suffix[1:].lower()
    require(ext in media + ["txt", "md"] + list(signatures), "Unsupported format", 415)
    with engine.begin() as c:
        a = access(c, u, w, True)
        owner = a["owner"]
        p = one(c, plans, plans.c.id == one(c, users, users.c.id == owner)["plan"])
        track(c, u["id"], "file_upload_started")
    id = uid()
    path = root / id
    try:
        size = 0
        h = hashlib.sha256()
        with path.open("xb") as dest:
            while buf := file.file.read(1024 * 1024):
                if not size:
                    if ext in ("txt", "md"):
                        ok = b"\x00" not in buf
                    elif ext in signatures:
                        ok = any(buf.startswith(x) for x in signatures[ext])
                    else:
                        ok = buf[4:8] == b"ftyp"
                    require(ok, "File signature mismatch", 415)
                size += len(buf)
                require(
                    size <= int(env("MAX_MB", "200")) * 1048576, "Upload too large", 413
                )
                h.update(buf)
                dest.write(buf)
        require(size, "Empty file", 422)
        if ext in ("docx", "pptx"):
            try:
                with zipfile.ZipFile(path) as z:
                    require(
                        (
                            "word/document.xml"
                            if ext == "docx"
                            else "ppt/presentation.xml"
                        )
                        in z.namelist()
                        and sum(i.file_size for i in z.infolist()) <= 100000000,
                        "Invalid or oversized Office document",
                        415,
                    )
            except zipfile.BadZipFile:
                raise HTTPException(415, "Invalid Office document") from None
        seconds = 0
        if ext in media:
            info = subprocess.run(
                [
                    "ffprobe",
                    "-v",
                    "error",
                    "-protocol_whitelist",
                    "file,pipe",
                    "-show_entries",
                    "format=duration:stream=codec_type",
                    "-of",
                    "json",
                    str(path),
                ],
                capture_output=True,
                timeout=20,
            )
            try:
                probe = json.loads(info.stdout)
                require(
                    any(
                        x.get("codec_type") == "audio" for x in probe.get("streams", [])
                    ),
                    "A speech audio track is required",
                    422,
                )
                seconds = float(probe["format"]["duration"])
            except (ValueError, KeyError, TypeError):
                seconds = 0
            require(0 < seconds <= 7200, "Invalid media or over two hours", 422)
        with engine.begin() as c:
            access(c, u, w, True)
            c.execute(s.select(users).where(users.c.id == owner).with_for_update())
            require(
                not one(
                    c, sources, sources.c.wid == w, sources.c.digest == h.hexdigest()
                ),
                "Already uploaded",
                409,
            )
            require(
                total(
                    c,
                    sources.c.size,
                    sources.c.wid.in_(
                        s.select(spaces.c.id).where(spaces.c.owner == owner)
                    ),
                )
                + size
                <= p["mb"] * 1048576,
                "Storage limit reached",
                413,
            )
            require(
                total(
                    c,
                    events.c.value,
                    events.c.owner == owner,
                    events.c.name == "media_seconds",
                    events.c.created > time.time() - 2592000,
                )
                + seconds
                <= p["minutes"] * 60,
                "Transcription allowance exceeded",
                429,
            )
            if seconds:
                track(c, owner, "media_seconds", id, seconds)
            add(
                c,
                sources,
                id=id,
                wid=w,
                name=name,
                kind=kind[:40],
                ext=ext,
                size=size,
                digest=h.hexdigest(),
                seconds=seconds,
            )
            storage.persist(id)
            track(c, u["id"], "file_upload_completed", id)
        return id
    except (subprocess.TimeoutExpired, FileNotFoundError) as exc:
        path.unlink(missing_ok=True)
        raise HTTPException(
            503, "Check FFprobe installation and media processing availability."
        ) from exc
    except Exception:
        path.unlink(missing_ok=True)
        raise


def getfile(c, u, id, edit=False):
    f = one(c, sources, sources.c.id == id)
    require(f)
    access(c, u, f["wid"], edit)
    return f


@api.get("/files/{id}")
def download(id: str, request: Request, u=Depends(current)):
    with engine.begin() as c:
        f = getfile(c, u, id)
    local = FileResponse(
        root / id,
        filename=f["name"],
        media_type={
            "pdf": "application/pdf",
            "mp4": "video/mp4",
            "webm": "video/webm",
            "mp3": "audio/mpeg",
            "wav": "audio/wav",
            "mov": "video/quicktime",
            "m4a": "audio/mp4",
            "png": "image/png",
            "jpg": "image/jpeg",
            "jpeg": "image/jpeg",
        }.get(f["ext"], "application/octet-stream"),
        content_disposition_type="inline",
    )
    return storage.serve(id, request, local)


@api.get("/files/{id}/text")
def preview(id: str, u=Depends(current)):
    with engine.begin() as c:
        getfile(c, u, id)
        return [
            dict(r)
            for r in c.execute(
                s.select(chunks.c.id, chunks.c.body, chunks.c.loc)
                .where(chunks.c.sid == id)
                .order_by(chunks.c.seq)
            ).mappings()
        ]


@api.put("/files/{id}")
def update(id: str, d: dict, u=Depends(current)):
    with engine.begin() as c:
        f = getfile(c, u, id, True)
        if d.get("retry"):
            require(f["status"] in ("Ready", "Failed"), "Already processing", 409)
            values = dict(status="Queued", error="", updated=time.time())
        else:
            values = dict(
                name=str(d.get("name") or f["name"])[:180],
                kind=str(d.get("kind") or f["kind"])[:40],
            )
        c.execute(sources.update().where(sources.c.id == id).values(**values))


@api.delete("/files/{id}")
def delete(id: str, u=Depends(current)):
    with engine.begin() as c:
        f = getfile(c, u, id, True)
        # Keep numbering stable for existing study material while removing copied evidence.
        for row in c.execute(
            s.select(items.c.id, items.c.refs).where(items.c.wid == f["wid"])
        ).mappings():
            if any(r.get("sid") == id for r in row["refs"]):
                refs = [
                    {"deleted": True} if r.get("sid") == id else r for r in row["refs"]
                ]
                c.execute(
                    items.update().where(items.c.id == row["id"]).values(refs=refs)
                )
        c.execute(sources.delete().where(sources.c.id == id))
    storage.remove(id)
