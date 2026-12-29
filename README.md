![LearnLens AI · Ask about a lecture, check the source and practice what you found](docs/visuals/cover.svg)

[Interactive sample](https://learnlens-ai-kappa.vercel.app/demo) · [Product case study](docs/CASE_STUDY.md) · [25-case report](evaluation/EXPANDED.md) · [Run locally](docs/SETUP.md)

LearnLens turns course files into a study workspace. Ask a question, jump to the page or lecture timestamp behind the answer, then practice with a quiz or flashcards.

The online sample uses fictional material and fixed interactions. Run the app locally to use your own files and models.

## From a question to its source

![LearnLens workspace with source selection, cited chat and study tools](docs/screenshots/workspace.png)

In this example, a student asks about deadlock. The answer cites page two of the PDF. Four other passages stay folded away until the student wants to compare them.

[Explore the phone layout](docs/screenshots/phone.png) · [View dark mode](docs/screenshots/dark.png) · [See the dashboard](docs/screenshots/dashboard.png)

| Check the source | Plan revision |
|---|---|
| ![PDF citation](docs/screenshots/citation.png) | ![Revision planner](docs/screenshots/planner.png) |

## How well did it work?

[![25 simulated journeys. 20 direct hits, one correct excerpt and four misses. Median response time 14.92 seconds, maximum 25.12 seconds.](docs/visuals/outcomes.svg)](evaluation/EXPANDED.md)

The local test used **25 simulated accounts** with distinct files and questions. The questions started together. No human participants took part.

- **20 answers** included the required content and cited the right page. One more case surfaced a relevant passage without claiming an answer.
- **Four questions** about median, mean, density and diffusion went unanswered despite evidence in the source.
- All 25 files processed. All 25 deliberately wrong quiz submissions scored zero. The API denied all 100 selected unauthorized requests.

[Explore all 25 tasks](evaluation/EXPANDED.md) · [Inspect the raw data](evaluation/expanded.json) · [Review scoring rules](evaluation/README.md)

## What the experiment changed

A small local model repeatedly failed to answer “Why use a cache?” even though the PDF gave the reason. A shorter-answer prompt didn’t fix it. The final design offers a relevant excerpt when the evidence check rejects a generated answer and the source matches the question terms.

| Same 10 simulated student workflows per run | Direct answers passing content and page checks | Correctly located excerpts | Unresolved |
|---|---:|---:|---:|
| Baseline | 9 | 0 | 1 |
| Shorter prompt | 9 | 0 | 1 |
| Excerpt fallback | 8 | 1 | 1 |

The cache case gained a path to the source. The median question failed in the final run. Overall coverage remained 9/10. A larger, independently graded set is needed before drawing conclusions about quality. All 40 selected access checks returned the expected denials in each run.

[Read the decision and next experiment](docs/CASE_STUDY.md) · [Inspect individual answers](evaluation/final.json) · [Check test coverage](docs/FINAL_AUDIT.md)

## How it works

```mermaid
flowchart LR
  UI[React workspace] --> API[FastAPI with access checks]
  API --> Store[(Private files and job records)]
  Worker[Python worker] --> Store
  Worker --> Parse[Text extraction or speech transcription]
  Parse --> Index[(Chunks, locations and embeddings)]
  API --> Search[Search selected sources]
  Search --> Index
  Search --> Model[Local language model]
  Model --> Guard[Check answer and references]
  Guard --> UI
```

The worker keeps source locations alongside 384-dimensional vectors. The chat service searches within the selected workspace and checks generated citations before returning a source-based answer. General chat is separate. SQLite and filesystem storage support local development. PostgreSQL and private object storage are optional.

## Try it

With Node 24 installed, start the sample from the repository root.

```sh
npm --prefix web ci
npm --prefix web run dev
```

Open [localhost:5173/demo](http://localhost:5173/demo). For real uploads, follow the [Windows or Linux setup](docs/SETUP.md). To verify the published results with Python alone, run `python evaluation/verify.py`.

[API](docs/API.md) · [Schema](docs/DATABASE_SCHEMA.md) · [Metrics](docs/METRICS.md) · [Deployment notes](docs/DEPLOYMENT.md) · [Mobile view](docs/screenshots/phone.png)

Built with AI-assisted development. The repository includes synthetic examples, test code and measured outputs. Model weights, credentials, private uploads and deployment-specific configuration are excluded.
