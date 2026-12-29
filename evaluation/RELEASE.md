# Final evaluation · Does a citation answer the question?

[Product decision](../docs/CASE_STUDY.md) · [First challenge](challenge.json) · [Final responses and passages](release.json) · [Setup and scoring](README.md)

![25 simulated accounts with 22 direct hits and three source excerpts](../docs/visuals/release.svg)

Each synthetic account received a two-page PDF with a distractor on page one. A barrier started 25 local question tasks together. Each task asked one supported question, the same unrelated prompt about photosynthesis and a question about an absent date, discoverer or textbook. The first challenge and release used the same 25 cases. This is a regression study, with no human testers.

| Metric | First challenge | Release |
|---|---:|---:|
| Direct answer with required words and page | 20 | 22 |
| Correctly located related excerpt | 4 | 3 |
| Missed available evidence | 1 | 0 |
| On-topic unsupported question refused | 20/25 | 25/25 |
| Repeated unrelated question refused | 25/25 | 25/25 |
| Median for first question | 17.44 s | 14.53 s |
| Maximum for first question | 37.91 s | 25.34 s |

In each run all 25 PDFs became ready, 25 deliberately wrong quiz submissions scored zero, 25 card reviews set a future due date and 75 revision blocks were created. Each account tried to read its neighbor's workspace items, file bytes and extracted text, then requested admin access. The 75 reads returned 404 and the 25 admin checks returned 403.

## What went wrong

Five questions in the first challenge drew irrelevant answers. For example, the textbook question about inflation returned a real citation describing chlorophyll. A sentence present in the source can still fail to answer the question. The revised rules check for date or attribution evidence before accepting those question types. They may refuse valid synonyms. Model variability and machine load can affect both answers and times. The differences between two runs cannot establish the size of a causal effect.

## Per-account comparison

| ID | Topic | First | Release | Release time | Unsupported prompt, first → release |
|---:|---|---|---|---:|---|
| 1 | Deadlock | Direct | Direct | 8.66 s | Refused → Refused |
| 2 | Evaporation | Direct | Direct | 9.64 s | Refused → Refused |
| 3 | Opportunity cost | Direct | Direct | 12.56 s | **Answered** → Refused |
| 4 | Median | Excerpt | Direct | 13.39 s | Refused → Refused |
| 5 | Cache | Excerpt | Excerpt | 24.39 s | Refused → Refused |
| 6 | Inertia | Direct | Direct | 17.44 s | Refused → Refused |
| 7 | Metaphor | Direct | Direct | 5.48 s | Refused → Refused |
| 8 | Break-even | Direct | Direct | 15.34 s | Refused → Refused |
| 9 | Primary key | Direct | Direct | 25.06 s | Refused → Refused |
| 10 | Queue | Direct | Direct | 12.09 s | Refused → Refused |
| 11 | Osmosis | Direct | Direct | 18.47 s | Refused → Refused |
| 12 | Inflation | Direct | Direct | 16.53 s | **Answered** → Refused |
| 13 | Friction | Direct | Direct | 24.25 s | Refused → Refused |
| 14 | Mean | Excerpt | Excerpt | 22.20 s | **Answered** → Refused |
| 15 | Chlorophyll | Direct | Direct | 6.64 s | Refused → Refused |
| 16 | Stack | Direct | Direct | 23.61 s | Refused → Refused |
| 17 | Depreciation | Direct | Direct | 8.64 s | **Answered** → Refused |
| 18 | Alliteration | Direct | Direct | 14.53 s | Refused → Refused |
| 19 | Density | Excerpt | Excerpt | 25.34 s | Refused → Refused |
| 20 | Erosion | Direct | Direct | 10.44 s | Refused → Refused |
| 21 | Probability | Direct | Direct | 11.59 s | Refused → Refused |
| 22 | Index | Direct | Direct | 21.58 s | Refused → Refused |
| 23 | Catalyst | Direct | Direct | 6.06 s | **Answered** → Refused |
| 24 | Quorum | Direct | Direct | 7.27 s | Refused → Refused |
| 25 | Diffusion | Miss | Direct | 19.53 s | Refused → Refused |

## Reproduce

Use the [model setup](README.md) from a fresh terminal. Leave EXPERIMENT unset and run the following PowerShell commands from the repository root.

```powershell
$env:COHORT_SIZE="25"
$env:CHECK_NEAR_MISSES="1"
python -m evaluation.cohort
python evaluation/verify.py
```

The simulation writes evaluation/latest.json. The verifier checks the archived results separately and validates reference indices and passage locations in both challenge runs. For the original evaluation code, see [the earlier revision](https://github.com/kavyakumar007/LearnLens-AI/tree/b7c85cf/evaluation). The first challenge is an archived intermediate run before the relation check was added.

The exercise uses two short sentences per PDF, three English negative templates, local model servers and synthetic IPs. The examples informed the product changes. An independent set, longer documents, shared campus networks and human relevance ratings are still needed.
