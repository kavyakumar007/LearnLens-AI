import json
import math
from urllib.parse import urlparse

import httpx

from .db import env

base = env("OLLAMA_URL", "http://localhost:11434")


def trusted_local(url):
    return urlparse(url).hostname in ("localhost", "127.0.0.1", "::1", "ollama")


if not trusted_local(env("EMBED_URL") or base):
    raise RuntimeError("Embedding endpoint must be local or the Compose ollama service")
destination = env("CHAT_URL") or base
if not trusted_local(destination) and (
    env("CLOUD") != "1" or not destination.startswith("https://")
):
    raise RuntimeError("Remote generation requires HTTPS and CLOUD=1")
model = env("EMBED_MODEL", "all-minilm")
version = model + "@" + env("EMBED_VERSION", "1")


def create_embedding(text_list):
    url = env("EMBED_URL")
    r = httpx.post(
        url or base + "/api/embed",
        json={"model": model, "input": text_list},
        timeout=180,
    )
    r.raise_for_status()
    vectors = (
        [d["embedding"] for d in r.json()["data"]] if url else r.json()["embeddings"]
    )
    if len(vectors) != len(text_list):
        raise ValueError("Embedding count mismatch")
    for v in vectors:
        if len(v) != 384:
            raise ValueError("Expected 384 dimensional embeddings")
        norm = math.sqrt(sum(x * x for x in v))
        if not math.isfinite(norm) or norm == 0:
            raise ValueError("Embedding must have a finite, nonzero norm")
        yield [x / norm for x in v]


def generate(system, prompt, structured=False):
    url = env("CHAT_URL")
    data = dict(
        model=env("LLM_MODEL", "llama3.2"),
        messages=[
            dict(role="system", content=system),
            dict(role="user", content=prompt),
        ],
        stream=True,
    )
    if structured:
        if url:
            data["response_format"] = {
                "type": "json_schema",
                "json_schema": {"name": "study_quiz", "schema": structured},
            }
        else:
            data["format"] = structured
    if url:
        if env("TUNNEL_PILOT") == "1" and not structured:
            data.update(temperature=0.1, max_tokens=256, frequency_penalty=0.4)
        else:
            data.update(temperature=0.1, max_tokens=1500)
    else:
        data["options"] = {"temperature": 0.1, "num_predict": 1500}
    headers = (
        {"Authorization": "Bearer " + env("API_KEY")} if url and env("API_KEY") else {}
    )
    with httpx.stream(
        "POST", url or base + "/api/chat", headers=headers, json=data, timeout=240
    ) as r:
        r.raise_for_status()
        for line in r.iter_lines():
            if not line or line.startswith(":"):
                continue
            line = line.removeprefix("data:").strip()
            if line == "[DONE]":
                break
            obj = json.loads(line)
            if "error" in obj:
                raise ValueError("Provider error")
            if url and obj.get("choices") == []:
                continue
            token = (
                obj["choices"][0]["delta"].get("content")
                if url
                else obj["message"]["content"]
            )
            if token:
                yield token
