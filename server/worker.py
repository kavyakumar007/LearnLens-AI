import subprocess
import tempfile
import time
import zipfile
from functools import lru_cache

from . import storage
from .db import chunks, engine, env, one, s, sources, spaces, track
from .models import create_embedding, version

media = "mp3 wav m4a mp4 mov webm mkv".split()


@lru_cache
def whisper():
    from faster_whisper import WhisperModel

    return WhisperModel(
        env("WHISPER_MODEL", "tiny"), device="cpu", compute_type="int8", cpu_threads=4
    )


def ocr(image):
    import pytesseract

    return pytesseract.image_to_string(image, lang=env("OCR_LANG", "eng"), timeout=60)


def extract(path, ext):
    if ext in media:
        with tempfile.TemporaryDirectory() as d:
            out = d + "/audio.wav"
            subprocess.run(
                [
                    "ffmpeg",
                    "-v",
                    "error",
                    "-nostdin",
                    "-protocol_whitelist",
                    "file,pipe",
                    "-i",
                    str(path),
                    "-vn",
                    "-ac",
                    "1",
                    "-ar",
                    "16000",
                    "-t",
                    "7200",
                    out,
                ],
                timeout=600,
                check=True,
            )
            segments, _ = whisper().transcribe(out, beam_size=2)
            for seg in segments:
                yield seg.text, dict(start=seg.start, end=seg.end)
    elif ext == "pdf":
        from pypdf import PdfReader

        doc = PdfReader(path)
        for i, page in enumerate(doc.pages):
            text = page.extract_text()
            scanned = len(text.strip()) < 12
            if scanned and (page.images or not text.strip()):
                import pypdfium2 as pdf

                if not page.images and not text.strip():
                    continue
                with pdf.PdfDocument(str(path)) as doc_image:
                    bitmap = doc_image[i]
                    scale = min(2, 3200 / max(bitmap.get_size()))
                    text = ocr(bitmap.render(scale=scale).to_pil()) or text
            yield text, dict(page=i + 1, ocr=scanned)
    elif ext in ["docx", "pptx"]:
        with zipfile.ZipFile(path) as z:
            if sum(f.file_size for f in z.infolist()) > 100000000:
                raise ValueError()
        if ext == "docx":
            from docx import Document

            doc = Document(path)
            section = ""
            for i, p in enumerate(doc.paragraphs):
                if p.style.name.startswith("Heading"):
                    section = p.text
                yield p.text, dict(paragraph=i + 1, section=section)
            for i, t in enumerate(doc.tables):
                yield (
                    "\n".join(" | ".join(c.text for c in r.cells) for r in t.rows),
                    dict(table=i + 1),
                )
        else:
            from pptx import Presentation

            for i, slide in enumerate(Presentation(path).slides):
                text = "\n".join(getattr(sh, "text", "") for sh in slide.shapes)
                if slide.has_notes_slide and slide.notes_slide.notes_text_frame:
                    text += "\n" + slide.notes_slide.notes_text_frame.text
                yield text, dict(slide=i + 1)
    elif ext in ("txt", "md"):
        yield path.read_text("utf-8-sig"), dict(section=1)
    else:
        from PIL import Image

        yield ocr(Image.open(path)), dict(ocr=True)


def split(text):
    size = max(64, int(env("CHUNK_CHARS", "600")))
    while text.strip():
        end = (
            len(text)
            if len(text) <= size
            else max(
                text.rfind("\n", size // 2, size), text.rfind(" ", size // 2, size), 0
            )
            or size
        )
        yield text[:end].strip()
        if end >= len(text):
            break
        text = text[end - size // 7 :]


def work():
    with engine.begin() as c:
        c.execute(
            sources.update()
            .where(
                sources.c.updated < time.time() - 10800,
                sources.c.status.notin_(["Ready", "Failed", "Queued"]),
            )
            .values(status="Failed", error="Worker interrupted. Retry.")
        )
        f = (
            c.execute(
                s.select(sources)
                .where(sources.c.status == "Queued")
                .order_by(sources.c.created)
                .with_for_update(skip_locked=True)
                .limit(1)
            )
            .mappings()
            .first()
        )
        if not f:
            return False
        id = f["id"]
        user = one(c, spaces, spaces.c.id == f["wid"])["owner"]
        where = sources.c.id == id
        stage = "Transcribing" if f["ext"] in media else "Extracting"
        if not c.execute(
            sources.update()
            .where(where, sources.c.status == "Queued")
            .values(status=stage, updated=time.time())
        ).rowcount:
            return False

    def state(name):
        with engine.begin() as c:
            if not c.execute(
                sources.update().where(where).values(status=name, updated=time.time())
            ).rowcount:
                raise InterruptedError()

    try:
        with storage.materialize(id) as path:
            parts = list(extract(path, f["ext"]))
        state("Chunking")
        batch = [
            dict(sid=id, body=b, loc=loc, model=version)
            for text, loc in parts
            for b in split(text)
            if b
        ]
        if not batch or len(batch) > 10000:
            raise ValueError()
        stage = "Embedding"
        state(stage)
        for i in range(0, len(batch), 16):
            group = batch[i : i + 16]
            for j, v in enumerate(create_embedding([b["body"] for b in group])):
                group[j].update(embedding=v, seq=i + j)
        with engine.begin() as c:
            if c.execute(
                sources.update()
                .where(where, sources.c.status == stage)
                .values(status="Ready", updated=time.time())
            ).rowcount:
                c.execute(chunks.delete().where(chunks.c.sid == id))
                c.execute(chunks.insert(), batch)
                track(c, user, "source_ready", id)
    except Exception as e:
        with engine.begin() as c:
            if c.execute(
                sources.update()
                .where(where)
                .values(
                    status="Failed",
                    error=stage
                    + " failed ("
                    + type(e).__name__
                    + "). Check the file, OCR or model service.",
                )
            ).rowcount:
                track(c, user, "file_processing_failed", id)
    return True


if __name__ == "__main__":
    while True:
        if not work():
            time.sleep(1)
