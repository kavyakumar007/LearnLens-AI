"""Private object storage, with local files for offline installations."""

import tempfile
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import quote

import httpx
from fastapi.responses import StreamingResponse

from .db import env, root

bucket = env("STORAGE_BUCKET")
secret = env("STORAGE_SERVICE_KEY")
if bucket and not (secret and env("SUPABASE_URL")):
    raise RuntimeError("Missing private storage credentials")


def url(id):
    return (
        env("SUPABASE_URL").rstrip("/")
        + "/storage/v1/object/"
        + quote(bucket, safe="")
        + "/"
        + id
    )


def headers():
    return {"apikey": secret, "Authorization": "Bearer " + secret}


def persist(id):
    if bucket:
        path = root / id
        with path.open("rb") as data:
            h = {
                **headers(),
                "Content-Type": "application/octet-stream",
                "Content-Length": str(path.stat().st_size),
            }
            httpx.post(url(id), headers=h, content=data, timeout=240).raise_for_status()
        path.unlink()


def remove(id):
    if bucket:
        r = httpx.request(
            "DELETE",
            url(id).rsplit("/", 1)[0],
            headers=headers(),
            json={"prefixes": [id]},
            timeout=60,
        )
        r.raise_for_status()
    (root / id).unlink(missing_ok=True)


@contextmanager
def materialize(id):
    if not bucket:
        yield root / id
        return
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / id
        with (
            httpx.stream(
                "GET",
                url(id).replace("/object/", "/object/authenticated/"),
                headers=headers(),
                timeout=180,
            ) as r,
            path.open("wb") as out,
        ):
            r.raise_for_status()
            for block in r.iter_bytes():
                out.write(block)
        yield path


def serve(id, request, local):
    if not bucket:
        return local
    h = headers()
    if request.headers.get("range"):
        h["Range"] = request.headers["range"]
    client = httpx.Client(timeout=120)
    try:
        r = client.send(
            client.build_request(
                "GET", url(id).replace("/object/", "/object/authenticated/"), headers=h
            ),
            stream=True,
        )
        if r.status_code != 416:
            r.raise_for_status()
    except Exception:
        client.close()
        raise

    def stream():
        try:
            yield from r.iter_bytes()
        finally:
            r.close()
            client.close()

    out = {
        k: r.headers[k]
        for k in ("content-length", "content-range", "accept-ranges")
        if k in r.headers
    }
    out["Content-Disposition"] = local.headers["content-disposition"]
    return StreamingResponse(
        stream(), status_code=r.status_code, headers=out, media_type=local.media_type
    )
