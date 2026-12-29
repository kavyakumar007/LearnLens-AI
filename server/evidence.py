"""Conservative evidence checks for source mode, independent of provider text."""

import re

REFUSAL = "I couldn't find sufficient information in your selected study materials. Try another source or use General AI."
STOP = set(
    """a an in as the of at or we its each other these into can would could should some provide suggests suggest exam is to it may will be by on that this how why where when can what was from with does which into your their these those there here has have had are for and about give show tell some answer following examples example explain describe discuss define please also very make create generate notes lecture lectures material materials sources important summary summarize summarise revision exam question questions overview step steps concept concepts main points key hardest selected simple language terms file files understand learn study pdf txt docx pptx mp4 passage excerpts topic more compare between differences difference number marks explain using based only""".split()
)


def terms(text):
    return {
        w for w in re.findall(r"\w+", text.casefold()) if len(w) > 1 and w not in STOP
    }


def relevant(question, refs):
    words = terms(question)
    if not words:
        return True
    return any(words & terms(r["text"]) for r in refs)


def supported(body, refs):
    """Require a retrievable passage for every nonempty claim. No free-form citation IDs."""
    if not refs or "INSUFFICIENT" in body.upper():
        return REFUSAL
    output = []
    for sentence in re.split(r"(?<=[.!?])\s+|\n+", re.sub(r"\[\d+\]", "", body)):
        sentence = sentence.strip()
        words = terms(sentence)
        if not words:
            continue
        best = max(range(len(refs)), key=lambda i: len(words & terms(refs[i]["text"])))
        evidence = refs[best]["text"]
        if not words.issubset(terms(evidence)) or not set(
            re.findall(r"\d+", sentence)
        ).issubset(re.findall(r"\d+", evidence)):
            return REFUSAL
        claim = f"{sentence} [{best + 1}]"
        if claim not in output:
            output.append(claim)
    return " ".join(output) or REFUSAL


def checked_notes(body, refs):
    """Keep individually supported sentences and rebuild their reference numbers."""
    lines = []
    for part in re.split(r"(?<=[.!?])\s+|\n+", body):
        claim = supported(part, refs)
        if claim != REFUSAL and claim not in lines:
            lines.append(claim)
    if not lines:
        return ""
    if any("start" in ref.get("loc", {}) for ref in refs):
        lines.insert(
            0,
            "Check technical terms against the recording. Automatic transcripts can mishear words.",
        )
    return "\n\n".join(lines)
