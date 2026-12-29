"""Check the published records without downloading models."""

import json
from pathlib import Path
from statistics import median

root = Path(__file__).parent
for name, expected in [
    ("baseline", (9, 0)),
    ("prompt-trial", (9, 0)),
    ("final", (8, 1)),
    ("expanded", (20, 1)),
]:
    rows = json.loads((root / f"{name}.json").read_text(encoding="utf8"))
    assert [x["case"] for x in rows] == list(range(1, 26 if name == "expanded" else 11))
    for row in rows:
        assert row["ready"] and row["review"] and row["grading"] and row["blocks"] == 3
        assert row["denials"] == [404, 404, 404, 403] and row["refused_unknown"]
    direct = sum(x["page_2"] and x["match"] for x in rows)
    excerpts = sum(x.get("related_page_2", False) for x in rows)
    times = [x["seconds"] for x in rows]
    print(
        name,
        "direct",
        direct,
        "excerpt",
        excerpts,
        "median",
        median(times),
        "max",
        max(times),
    )
    assert (direct, excerpts) == expected
