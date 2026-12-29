# LearnLens AI

**Find the explanation in your own course material. Check the page or lecture timestamp. Turn it into a revision session.**

[Try the interactive sample](https://learnlens-ai-kappa.vercel.app/demo) · [Product case study](docs/CASE_STUDY.md) · [Evaluation data](evaluation/) · [Run locally](docs/SETUP.md)

The public sample uses fictional material and fixed interactions. The full application runs locally with a worker and language models. This is a portfolio MVP evaluated with synthetic accounts. A student usability study is still pending.

![LearnLens workspace with source selection, cited chat and study tools](docs/screenshots/workspace.png)

## One study session

Imagine revising operating systems before an exam. Your notes define deadlock, but you remember a different explanation from the lecture.

1. Create a subject workspace and add both files. Select which sources to search.
2. Ask a question and follow the citation back to the PDF or recording. If the answer fails the evidence check, LearnLens may show a labeled passage for you to inspect.
3. Practice with a quiz, review flashcards and schedule topics against the exam date. Compare syllabus coverage with past papers to decide where to spend time.

| Check the source | Plan revision |
|---|---|
| ![PDF citation](docs/screenshots/citation.png) | ![Revision planner](docs/screenshots/planner.png) |

## 25 simulated students · latest run

**20/25** direct answers passed the content and citation checks. **1/25** showed a correctly located excerpt. **4/25** missed evidence present in the PDF. Median response time was **14.92 seconds** with 25 question tasks starting together.

All 25 files processed, all 25 deliberately incorrect quiz submissions scored zero and all 100 selected access attempts were denied. These are local software checks. No human participants took part.

[See all 25 tasks and failure cases](evaluation/EXPANDED.md) · [Raw results](evaluation/expanded.json)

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
