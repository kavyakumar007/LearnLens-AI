"""Check the published records without downloading models."""

import json
import re
from pathlib import Path
from statistics import median

root = Path(__file__).parent
for name, expected in [
    ("baseline", (9, 0)),
    ("prompt-trial", (9, 0)),
    ("final", (8, 1)),
    ("expanded", (20, 1)),
    ("challenge", (20, 4)),
    ("release", (22, 3)),
]:
    rows = json.loads((root / f"{name}.json").read_text(encoding="utf8"))
    assert [x["case"] for x in rows] == list(
        range(1, 26 if name in ("expanded", "challenge", "release") else 11)
    )
    for row in rows:
        assert row["ready"] and row["review"] and row["grading"] and row["blocks"] == 3
        assert row["denials"] == [404, 404, 404, 403] and row["refused_unknown"]
    if name in ("challenge", "release"):
        for row in rows:
            refs = row["passages"]
            assert all(ref["own_file"] for ref in refs)
            indexes = [int(v) for v in re.findall(r"\[(\d+)\]", row["answer"])]

            def correct(index):
                return (
                    0 < index <= len(refs)
                    and refs[index - 1]["page"] == 2
                    and row["expected"] in refs[index - 1]["text"]
                )

            assert row["page_2"] == (bool(indexes) and all(correct(i) for i in indexes))
            if row["related_page_2"]:
                assert (
                    len(refs) == 1 and correct(1) and "related passage" in row["answer"]
                )
            assert row["refused_related"] == row["unsupported_response"].startswith(
                "I couldn't find sufficient information"
            )
        refusals = sum(row["refused_related"] for row in rows)
        print(name, "related questions refused", refusals)
        assert refusals == (25 if name == "release" else 20)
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
