"""Regenerate the README graphics from the published run and the app's mascot."""

import json
from pathlib import Path
from statistics import median
from xml.sax.saxutils import escape

root = Path(__file__).resolve().parents[1]
out = root / "docs" / "visuals"
out.mkdir(exist_ok=True)
rows = json.loads((root / "evaluation/release.json").read_text(encoding="utf8"))
ink, muted, violet, teal, coral = "#191939", "#545876", "#564ce1", "#007863", "#bf443a"


def text(x, y, string, size=20, color=ink, weight=500, anchor="start"):
    return f'<text x="{x}" y="{y}" fill="{color}" font-size="{size}" font-weight="{weight}" text-anchor="{anchor}">{escape(str(string))}</text>'


def rect(x, y, w, h, color, r=0):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{color}"/>'


def save(name, height, title, parts):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="{height}" viewBox="0 0 1080 {height}" font-family="Arial, sans-serif" role="img"><title>{title}</title>\n'
    (out / f"{name}.svg").write_text(
        svg + "\n".join(parts) + "\n</svg>\n", encoding="utf8"
    )


mascot = (root / "web/public/studio.svg").read_text(encoding="utf8")
art = mascot.split(">", 1)[1].rsplit("</svg>", 1)[0]
save(
    "cover",
    330,
    "LearnLens AI · Course materials, cited answers and recall practice",
    [
        '<defs><linearGradient id="night"><stop stop-color="#181836"/><stop offset="1" stop-color="#39328b"/></linearGradient></defs>',
        rect(0, 0, 1080, 330, "url(#night)", 26),
        rect(58, 55, 32, 5, "#89f9cf", 2),
        text(105, 64, "AI STUDY WORKSPACE", 18, "#b5ffe2", 700),
        text(53, 156, "LearnLens", 82, "#ffffff", 700),
        text(482, 156, "AI", 82, "#a99fff", 700),
        text(58, 222, "Ask about a lecture. Check the source.", 31, "#ffffff", 500),
        text(58, 267, "Practice what you found.", 31, "#b5ffe2", 500),
        f'<g transform="translate(657 1) scale(.70)" fill="none">{art}</g>',
    ],
)


def outcome(row):
    if row["match"] and row["page_2"]:
        return 0
    return 1 if row["related_page_2"] else 2


colors = [violet, teal, coral]
counts = [sum(outcome(r) == i for r in rows) for i in range(3)]
assert len(rows) == 25
times = sorted(r["seconds"] for r in rows)
parts = [
    rect(0, 0, 1080, 618, "#f3f3fd", 26),
    text(40, 55, "25 simulated student journeys", 36, ink, 700),
    text(
        40,
        90,
        "Source questions  /  Local models  /  Concurrent start",
        21,
        muted,
    ),
    rect(32, 122, 456, 450, "white", 20),
    rect(504, 122, 544, 450, "white", 20),
    text(60, 171, "Answer checks", 26, ink, 700),
    text(532, 171, "Time to answer", 26, ink, 700),
    text(532, 222, f"{median(times):.2f} s", 38, violet, 700),
    text(720, 220, "median", 21, muted),
    text(532, 256, f"Slowest response   {max(times):.2f} s", 20, muted),
]
for i, r in enumerate(rows):
    x, y = 60 + i % 5 * 47, 210 + i // 5 * 47
    parts.extend(
        [
            rect(x, y, 40, 40, colors[outcome(r)], 11),
            text(x + 20, y + 27, r["case"], 18, "white", 700, "middle"),
        ]
    )
for i, label in enumerate(["Direct hits", "Excerpts", "Misses"]):
    y = 235 + 77 * i
    parts.extend(
        [
            text(315, y, f"{counts[i]} / 25", 27, colors[i], 700),
            text(315, y + 28, label, 19, muted),
        ]
    )
parts.extend(
    [
        text(60, 496, "Each tile is a case ID.", 20, muted),
        text(60, 531, "Colors match the timing chart.", 20, muted),
    ]
)
scale = 198 / (10 * (int(max(times) // 10) + 1))
for tick in range(0, int(max(times) // 10) * 10 + 11, 10):
    y = 486 - tick * scale
    parts.extend(
        [
            rect(588, y, 432, 1, "#d9daed"),
            text(572, y + 6, f"{tick}s", 16, muted, 500, "end"),
        ]
    )
for i, r in enumerate(sorted(rows, key=lambda r: r["seconds"])):
    x = 593 + i * 17
    h = round(r["seconds"] * scale, 2)
    parts.append(rect(x, round(486 - h, 2), 12, h, colors[outcome(r)], 5))
parts.extend(
    [
        text(590, 531, "Fastest", 18, muted),
        text(1018, 531, "Slowest", 18, muted, 500, "end"),
        text(
            40,
            602,
            "Direct hit = required answer fragments and citations to the correct file and page.",
            18,
            muted,
        ),
    ]
)
save(
    "release",
    618,
    "Answer outcomes and local response times for 25 simulated accounts",
    parts,
)
