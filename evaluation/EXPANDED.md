# 25 simulated student journeys

[Raw answers and timings](expanded.json) · [Scoring rules and setup](README.md) · [Test script](cohort.py)

One local run, 25 distinct synthetic sessions, 25 private workspaces and 25 different two-page PDFs. The first ten cases repeat the smaller experiment. Each client used a separate documentation-only IP address in FastAPI TestClient. This leaves rate limits enabled and does not measure a shared campus network. No browser users or public servers participated in this run.

![20 direct hits, one matching excerpt and four missed answers across 25 synthetic accounts](../docs/visuals/outcomes.svg)

| Check | Observed |
|---|---|
| Direct answer with required fragments and correct citations | 20/25 (80%) |
| Correct page surfaced as a labeled excerpt | 1/25 (4%) |
| Refusal despite available evidence | 4/25 (16%) |
| Local response time for the supported question | Median 14.92 s · maximum 25.12 s |
| Repeated unsupported question refused | 25/25 |
| Files ready, deliberately wrong quiz graded zero, review scheduled | 25/25 for each |
| Planner | 75 blocks across 25 schedules |
| Access denied as expected | 75 cross-account reads and 25 admin checks |

Uploads and worker jobs ran in sequence. Question tasks started together. Each then sent one unsupported question. Study checks ran in sequence. The shortest refusal took 5.33 seconds, so long waits alone cannot explain every miss. The quiz check covers a known wrong answer. It cannot demonstrate learning or item quality.

To repeat, use the [model setup](README.md), leave EXPERIMENT unset and set `$env:COHORT_SIZE="25"` before running `python -m evaluation.cohort`. Unset COHORT_SIZE for the ten-case experiment.

| # | Question | Result | Seconds |
|---:|---|---|---:|
| 1 | What is deadlock? | Direct hit | 9.14 |
| 2 | What does evaporation change liquid water into? | Direct hit | 9.86 |
| 3 | Define opportunity cost. | Direct hit | 20.66 |
| 4 | How do I find the median for an odd count? | **Miss** | 25.12 |
| 5 | Why use a cache? | Related excerpt | 19.92 |
| 6 | What is inertia? | Direct hit | 6.92 |
| 7 | What does a metaphor do? | Direct hit | 18.70 |
| 8 | When does a business break even? | Direct hit | 8.55 |
| 9 | Which field distinguishes records in a table? | Direct hit | 12.83 |
| 10 | How does a queue remove items? | Direct hit | 6.45 |
| 11 | What crosses a membrane during osmosis? | Direct hit | 23.67 |
| 12 | What is inflation? | Direct hit | 23.70 |
| 13 | What does friction oppose? | Direct hit | 13.66 |
| 14 | How is the arithmetic mean calculated? | **Miss** | 15.45 |
| 15 | Which pigment absorbs light energy in green plants? | Direct hit | 16.75 |
| 16 | Which element does a stack remove first? | Direct hit | 22.30 |
| 17 | What does depreciation allocate? | Direct hit | 21.78 |
| 18 | Which sounds repeat in alliteration? | Direct hit | 11.92 |
| 19 | How is density calculated from mass and volume? | **Miss** | 23.52 |
| 20 | Which agents transport material during erosion? | Direct hit | 14.92 |
| 21 | What is the probability of an impossible event? | Direct hit | 10.61 |
| 22 | What is the storage tradeoff of a database index? | Direct hit | 11.55 |
| 23 | How does a catalyst speed up a reaction? | Direct hit | 7.56 |
| 24 | What is a quorum? | Direct hit | 17.41 |
| 25 | Which direction do particles move during diffusion? | **Miss** | 5.33 |
