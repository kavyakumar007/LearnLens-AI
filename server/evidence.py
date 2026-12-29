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


# A topic match alone cannot establish who originated something or when.
ORIGIN = re.compile(
    r"\b(discover|introduc|invent|coin|author|publish|document|develop|propos|establish|found|design|formulat|creat|writ)\w*\b",
    re.I,
)
YEAR_REQUEST = re.compile(r"\b(?:what|which)\s+year\b", re.I)


def answers_request(question, text):
    if YEAR_REQUEST.search(question) and not re.search(r"\b\d{3,4}\b", text):
        return False
    origin = ORIGIN.search(question)
    if origin and re.search(r"\b(who|when|which|what)\b", question, re.I):
        root = origin.group(1).lower()
        # Require the relation and subject in a single passage, even if the model
        # returns a perfectly copied sentence from elsewhere in the document.
        if not re.search(r"\b" + root + r"\w*\b", text, re.I):
            return False
        subject = {w for w in terms(question) if not w.startswith(root)}
        if subject and not subject & terms(text):
            return False
    return True


def relevant(question, refs):
    words = terms(question)
    if not words:
        return True
    return any(
        words & terms(r["text"]) and answers_request(question, r["text"]) for r in refs
    )


# Check one sentence at a time. Treat numbers with their sign, decimal and percent.
NUMBER = re.compile(r"[+-]?\d+(?:[.,]\d+)*%?")
NEGATION = re.compile(r"\b(?:no|never|not|without|cannot|neither|nor)\b|n['’]t\b", re.I)


def aligns(claim, sentence):
    def tokens(text):
        return [w for w in re.findall(r"\w+", text.casefold()) if w not in STOP]

    def numbers(text):
        return NUMBER.findall(text.replace("−", "-"))

    if bool(NEGATION.search(claim)) != bool(NEGATION.search(sentence)):
        return False
    if numbers(claim) and numbers(claim) != numbers(sentence):
        return False
    # An ordered subsequence prevents role reversals that pass a bag-of-words check.
    source = iter(tokens(sentence))
    return all(word in source for word in tokens(claim))


def related_match(query, passage):
    # Only this clearly labelled excerpt path permits looser question wording.
    prompts = {
        "use",
        "used",
        "using",
        "uses",
        "find",
        "calculate",
        "calculated",
        "determine",
        "do",
        "get",
    }
    words = terms(query) - prompts
    return bool(words and words <= terms(passage) and answers_request(query, passage))


def supported(body, refs, question=""):
    """Require a retrievable passage for every nonempty claim. No free-form citation IDs."""
    if not refs or "INSUFFICIENT" in body.upper():
        return REFUSAL
    output = []
    for sentence in re.split(r"(?<=[.!?])\s+|\n+", re.sub(r"\[\d+\]", "", body)):
        sentence = sentence.strip()
        words = terms(sentence)
        if not words:
            continue
        best = next(
            (
                i
                for i, ref in enumerate(refs)
                for part in re.split(r"(?<=[.!?])\s+|\n+", ref["text"])
                if aligns(sentence, part) and answers_request(question, part)
            ),
            None,
        )
        if best is None:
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
