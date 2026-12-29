import { useState } from "react";
import { Brand } from "./client";
import pilot from "./pilot.json";
import {
  ArrowRight,
  Play,
  FileText,
  Video,
  Sparkles,
  BookOpen,
  Layers,
  ClipboardList,
  GraduationCap,
  Check,
  ArrowUp,
  PanelLeft,
  PanelRight,
  NotebookPen,
  ChevronDown,
  Plus,
} from "lucide-react";
const files = [
  "Process Management.pdf",
  "Lecture 08 · Deadlocks",
  "OS Revision Notes.docx",
];
function Sample() {
  let [mode, M] = useState(0),
    [result, R] = useState("");
  return (
    <div className="preview" id="demo">
      <header>
        <PanelLeft />
        <b>Operating Systems</b>
        <ChevronDown />
        <div className="grow" />
        <small>Sample workspace</small>
        <PanelRight />
      </header>
      <div className="sample">
        <section>
          <h4>Sources</h4>
          {files.map((x, i) => (
            <button key={x} onClick={() => M(i + 1)}>
              {i === 1 ? (
                <Video color="#bd6642" />
              ) : (
                <FileText color="#5255d7" />
              )}
              {x}
            </button>
          ))}
        </section>
        <section>
          <div className="bubble">
            What are the four conditions for a deadlock?
          </div>
          <h4>
            <Sparkles /> LearnLens AI
          </h4>
          {!mode ? (
            <>
              <p>Deadlock requires all four conditions at once.</p>
              <ol className="conditions">
                <li>
                  <b>Mutual exclusion</b> Only one process can use a resource at
                  a time.
                </li>
                <li>
                  <b>Hold and wait</b> A process keeps one resource while
                  waiting for another.
                </li>
                <li>
                  <b>No preemption</b> Resources must be released voluntarily.
                </li>
                <li>
                  <b>Circular wait</b> Each process waits for the next in a
                  cycle.
                </li>
              </ol>
              <div className="wrap">
                <button className="chip" onClick={() => M(1)}>
                  <FileText /> PDF · Page 7
                </button>
                <button className="chip" onClick={() => M(2)}>
                  <Play /> Lecture · 14:32
                </button>
              </div>
            </>
          ) : (
            <div className="stack">
              <h3>
                {
                  [
                    "",
                    "Page 7 · Deadlock conditions",
                    "14:32 · Lecture transcript",
                    "Revision notes",
                    "Quick quiz",
                    "Flashcard",
                  ][mode]
                }
              </h3>
              {mode === 4 ? (
                <>
                  <p>
                    Which condition does a global resource ordering prevent?
                  </p>
                  {["Circular wait", "Mutual exclusion"].map((x, i) => (
                    <button
                      key={x}
                      onClick={() =>
                        R(
                          i
                            ? "Try again. Resources may still be exclusive."
                            : "Correct. Following one order prevents a cycle.",
                        )
                      }
                    >
                      {x}
                    </button>
                  ))}
                  {result}
                </>
              ) : mode === 5 ? (
                <button
                  onClick={() =>
                    R(
                      "Each process waits for a resource held by the next process in a cycle.",
                    )
                  }
                >
                  {result || "What is circular wait? · Flip"}
                </button>
              ) : (
                <p>
                  {
                    [
                      "",
                      "The necessary conditions are mutual exclusion, hold and wait, no preemption and circular wait.",
                      "Imagine two processes. Each holds a lock, and each needs the other lock to proceed. Neither can release its own.",
                      "Prevention strategy — break at least one of the four necessary conditions. For example, impose an order for acquiring locks.",
                    ][mode]
                  }
                </p>
              )}
              <button onClick={() => M(0)}>Return to answer</button>
            </div>
          )}
        </section>
        <section>
          <h4>Study tools</h4>
          {["Study notes", "Practice quiz", "Flashcards"].map((x, i) => {
            let Icon = [NotebookPen, ClipboardList, Layers][i];
            return (
              <button
                key={x}
                className={"tool t" + i}
                onClick={() => {
                  R("");
                  M(i + 3);
                }}
              >
                <Icon />
                {x}
              </button>
            );
          })}
        </section>
      </div>
    </div>
  );
}
export function Landing({ page }: any) {
  const scheduled = Boolean(pilot.url && !import.meta.env.VITE_API_ORIGIN);
  if (page === "preview")
    return (
      <main className="marketing">
        <div className="top row">
          <Brand />
          <b>Private preview</b>
        </div>
        <div className="hero">
          <h2>Explore a sample lesson</h2>
          <p>
            Try a citation, quiz or flashcard. This sample uses fixed answers.
            Sign-in, uploads and live AI are disabled.
          </p>
        </div>
        <Sample />
      </main>
    );
  if (page === "terms" || page === "privacy")
    return (
      <main className="content stack">
        <Brand />
        <h1>
          {page === "terms" ? "Terms of service" : "Privacy policy"} · Draft for
          review
        </h1>
        {page === "terms" ? (
          <p>
            Upload only material you have permission to process. Follow your
            institution’s academic integrity rules. Verify AI explanations
            against the original material. Estimates and historical patterns
            cannot guarantee marks. No purchases are available. Access may be
            suspended for abuse.
          </p>
        ) : (
          <p>
            LearnLens stores your profile, uploaded material, derived text,
            vectors, conversations, learning results, product events and
            submitted feedback. The service uses these to operate study tools
            and measure adoption. Workspace members may access shared sources.
            Cloud generation requires consent and sends questions and excerpts
            to the configured model. Delete files from Sources. Saved responses
            can retain excerpts until deleted. Erase app data from Settings.
            Hosted identity records and backups require separate handling. Use
            Feedback to contact the operator.
          </p>
        )}
        <a href="/">Home</a>
      </main>
    );
  return (
    <main className="marketing">
      <div className="top row">
        <Brand />
        <div className="row links">
          {[
            "Features",
            "How it works",
            "Exam preparation",
            scheduled ? "Pilot access" : "Pricing",
            "FAQ",
          ].map((x, i) => (
            <a key={x} href={"/#s" + i}>
              {x}
            </a>
          ))}
        </div>
        <div className="row">
          <a className={scheduled ? "btn primary" : "btn"} href="/login">
            {scheduled ? "Pilot login" : "Log in"}
          </a>
          {!scheduled && (
            <a className="btn primary" href="/signup">
              Get started free <ArrowRight />
            </a>
          )}
        </div>
      </div>
      {page === "demo" ? (
        <div className="hero demoIntro">
          <h1 className="demoTitle">Interactive demo</h1>
          <p>
            This lesson uses fixed answers. Open a citation or try the quiz.
          </p>
        </div>
      ) : (
        <div className="hero intro">
          <div className="lead">
            <div className="eyebrow">
              <GraduationCap /> Your personal AI tutor
            </div>
            <h1>
              Stop searching
              <br /> through lectures.
              <br />
              <em>Start learning.</em>
            </h1>
            <p>
              Ask about your notes or lectures. Check the exact page or
              timestamp, then practice with a quiz.
            </p>
            <div className="wrap">
              {!scheduled && (
                <a className="btn primary" href="/signup">
                  Start learning free <ArrowRight />
                </a>
              )}
              <a
                className={scheduled ? "btn primary" : "btn secondary"}
                href="/demo"
              >
                <Play /> Explore demo
              </a>
              {scheduled && (
                <a className="btn secondary" href="#s3">
                  How to join
                </a>
              )}
            </div>
            <div className="formats">
              <FileText /> PDF &amp; slides <Video /> Lectures <NotebookPen />{" "}
              Notes
            </div>
          </div>
          <img
            className="illustration"
            src="/studio.svg"
            alt="A smiling magnifying glass studying a spiral notebook"
          />
        </div>
      )}
      <Sample />
      <div className="below stack">
        <h2 id="s0">One place for a scattered semester</h2>
        <div className="grid">
          {[
            [
              "Bring your material",
              "Add PDFs, Word files, slides, text, images or recorded lectures to a private subject workspace.",
            ],
            [
              "Check the source",
              "Read the original page or jump to the spoken explanation. Choose exactly which files to search.",
            ],
            [
              "Practice recall",
              "Turn passages into revision notes, questions and flashcards. Look back at your attempts.",
            ],
          ].map(([x, y], i) => {
            let Icon = [BookOpen, Sparkles, Layers][i];
            return (
              <article key={x}>
                <Icon />
                <h3>{x}</h3>
                <p>{y}</p>
              </article>
            );
          })}
        </div>
        <h2 id="s1">How it works</h2>
        <ol className="steps grid">
          <li>Create a workspace for your course.</li>
          <li>Add your files and wait for Ready.</li>
          <li>Ask a question and check the source.</li>
        </ol>
        <h2 id="s2">Prepare for your exam</h2>
        <p>
          Compare your syllabus against your notes and previous papers. Find
          recurring topics and schedule revision before exam day. Past questions
          are a guide, never a guarantee.
        </p>
        {scheduled ? (
          <>
            <h2 id="s3">Join a scheduled pilot</h2>
            <p>
              The sample is open to everyone. Private workspaces require an
              invitation and organizer approval. Use the private link from your
              organizer, then sign in during your scheduled session.
            </p>
          </>
        ) : (
          <>
            <h2 id="s3">Pricing</h2>
            <div className="grid">
              {[
                "Free · ₹0",
                "Student Pro · ₹149/month",
                "Group · ₹499/month",
              ].map((x, i) => (
                <article key={x}>
                  <h3>{x}</h3>
                  <p>
                    {[3, 20, 50][i]} workspaces · {[10, 100, 300][i]} daily
                    questions
                  </p>
                  {i ? (
                    <small>Proposed · Coming soon</small>
                  ) : (
                    <a href="/signup">Get started free</a>
                  )}
                </article>
              ))}
            </div>
          </>
        )}
        <h2 id="s4">Frequently asked questions</h2>
        {[
          [
            "Can I study without a paid API?",
            "Yes. A self-hosted installation can use local models after download.",
          ],
          [
            "Are answers always correct?",
            "No. Open the cited material and verify claims, especially formulas and OCR text.",
          ],
          [
            "What does video analysis include?",
            "LearnLens transcribes speech. On-screen diagrams are not included.",
          ],
        ].map(([x, y]) => (
          <details key={x}>
            <summary>{x}</summary>
            <p>{y}</p>
          </details>
        ))}
        <a className="btn primary" href={scheduled ? "/login" : "/signup"}>
          {scheduled ? "Pilot login" : "Start learning free"} <ArrowRight />
        </a>
        <footer className="row">
          <Brand />
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
        </footer>
      </div>
    </main>
  );
}
