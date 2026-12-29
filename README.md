![LearnLens AI · Ask about a lecture, check the source and practice what you found](docs/visuals/cover.svg)

[Interactive sample](https://learnlens-ai-kappa.vercel.app/demo) · [Product case study](docs/CASE_STUDY.md) · [Evaluation](evaluation/RELEASE.md) · [Run locally](docs/SETUP.md)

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

[![25 simulated accounts. 22 direct hits and three correct excerpts. Median 14.53 seconds, maximum 25.34 seconds.](docs/visuals/release.svg)](evaluation/RELEASE.md)

**Can the tutor tell when a question has no answer in the notes?** Each synthetic account asked one question with an answer on page two, one unrelated question and one plausible question about a missing date or attribution. The local run used 25 separate sessions and workspaces. No human participants took part.

| What we checked | Final run |
|---|---|
| Required content and correct page citation | 22 of 25 direct answers passed |
| Source shown when generation failed the check | 3 correctly labeled excerpts covering cache, mean and density |
| On-topic questions missing evidence | 25 of 25 refused, up from 20 on the first challenge |
| Same unrelated prompt repeated across accounts | 25 of 25 refused |
| Cross-account reads and admin checks | 100 of 100 denied as expected |

These are regression checks on short, repeated examples. They do not establish general accuracy, user adoption or better grades. The plots show the first question per account only.

[Compare both runs](evaluation/RELEASE.md) · [Read each response](evaluation/release.json) · [Original 25-case baseline](evaluation/EXPANDED.md) · [Review QA results](docs/FINAL_AUDIT.md)

## The product decision

A valid citation can still be a bad answer. Asked which textbook introduced inflation, the model returned a citation about chlorophyll. The words were in the document, yet they had nothing to do with the request.

The tutor now checks word order, numbers and negation within a sentence. It looks for relevant evidence before answering selected date and attribution questions. When it can only locate a related passage, the interface labels that passage and records a separate event. This gives students a way to inspect the original without counting the excerpt as an answer.

[Read the product case study](docs/CASE_STUDY.md) · [See the earlier prompt comparison](evaluation/README.md)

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
