import { useState, useEffect } from "react";
import { api } from "./client";
import { Save, md, place } from "./main";
type R = Record<string, any>;
export function Study(p: any) {
  const { items, w, tool, selected, reload, patch, citations } = p,
    url = "/spaces/" + w.id;
  let [busy, B] = useState(false),
    [due, D] = useState(false);
  const kind = ({ quiz: "Quiz", cards: "Card", notes: "Notes" } as any)[tool];
  if (!kind) return <Analysis {...p} />;
  async function create(e: any) {
    e.preventDefault();
    let d: any = Object.fromEntries(new FormData(e.currentTarget));
    B(true);
    try {
      await api(url + "/study", {
        ...d,
        kind,
        selected,
        count: Number(d.count || 1),
        style: [d.style, d.language].join(" "),
      });
      await reload();
    } finally {
      B(false);
    }
  }
  let all = items.filter(
    (m: R) => m.kind === kind && (!due || !(m.payload.due > Date.now() / 1000)),
  );
  return (
    <div className="stack">
      <h2>{kind === "Card" ? "Flashcards" : kind}</h2>
      <form className="stack" onSubmit={create}>
        <input name="topic" placeholder="Topic (optional)" />
        <div className="wrap">
          {kind === "Notes" ? (
            <>
              <select aria-label="Format" name="style">
                {[
                  "Short notes",
                  "Detailed notes",
                  "Chapter summary",
                  "Revision sheet",
                  "Formula sheet",
                  "Definitions",
                  "Algorithms",
                  "Comparison table",
                  "Viva with answers",
                  "FAQ",
                  "Important exam questions",
                  "Mock exam paper",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <select aria-label="Language" name="language">
                <option>English</option>
                <option>Hindi</option>
              </select>
            </>
          ) : (
            <>
              <label>
                Count
                <input
                  name="count"
                  type="number"
                  min={1}
                  max={10}
                  defaultValue={3}
                />
              </label>
              {kind === "Quiz" && (
                <>
                  <select name="mode" aria-label="Format">
                    <option>Recall</option>
                    <option>Blank</option>
                    <option>MCQ</option>
                    <option>True or false</option>
                  </select>
                  <select name="style" aria-label="AI difficulty">
                    <option>Beginner</option>
                    <option>Intermediate</option>
                    <option>Advanced</option>
                  </select>
                </>
              )}
            </>
          )}
        </div>
        <small>
          {selected.length} selected ·{" "}
          {kind === "Notes"
            ? "Based on top passages only. Verify against the original."
            : "Practice exact source wording. AI suggests distractors for MCQ and true or false. The answer key comes from the original text."}
        </small>
        {!selected.length && (
          <p role="status">Select a ready file in Sources to get started.</p>
        )}
        <button disabled={busy || !selected.length} className="primary">
          {busy
            ? "Generating…"
            : "Generate " + kind.toLowerCase() + (kind === "Card" ? "s" : "")}
        </button>
      </form>
      {kind === "Card" && (
        <>
          <details>
            <summary>Make a card manually</summary>
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault();
                let f = e.currentTarget;
                await api(url + "/cards", Object.fromEntries(new FormData(f)));
                f.reset();
                reload();
              }}
            >
              <input name="topic" placeholder="Topic" />
              <input name="front" required placeholder="Front" />
              <input name="back" required placeholder="Back" />
              <button>Add card</button>
            </form>
          </details>
          <label>
            <input
              type="checkbox"
              checked={due}
              onChange={(e) => D(e.target.checked)}
            />{" "}
            Due only
          </label>
        </>
      )}
      {all.map((m: R) => {
        let data = m.payload,
          done = data.score != null;
        return (
          <article id={"output-" + m.id} className="box stack" key={m.id}>
            <h3>{m.title}</h3>
            {kind === "Quiz" ? (
              <form
                className="stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  let f = new FormData(e.currentTarget);
                  await api(
                    "/items/" + m.id + "/submit",
                    data.questions.map(
                      (_: any, i: number) => f.get(String(i)) || "",
                    ),
                  );
                  reload();
                }}
              >
                {done && (
                  <h2>
                    {data.correct}/{data.questions.length} · {data.score}% ·{" "}
                    {data.seconds}s elapsed
                  </h2>
                )}
                {data.questions.map((q: R, i: number) => (
                  <fieldset key={i}>
                    <legend>
                      {i + 1}. {q.question}
                    </legend>
                    {done ? (
                      <>
                        <p>Your answer — {data.answers[i] || "Skipped"}</p>
                        <b>Correct answer — {q.answer}</b>
                        <p>
                          {q.explanation} [{q.source}]
                        </p>
                      </>
                    ) : q.options.length ? (
                      q.options.map((x: string) => (
                        <label key={x} style={{ display: "block" }}>
                          <input
                            required
                            type="radio"
                            value={x}
                            name={String(i)}
                          />{" "}
                          {x}
                        </label>
                      ))
                    ) : (
                      <input name={String(i)} required />
                    )}
                  </fieldset>
                ))}
                {!done && <button className="primary">Submit quiz</button>}
              </form>
            ) : kind === "Card" ? (
              <details key={data.due || 0}>
                <summary>
                  Flip card · {data.topic} ·{" "}
                  {data.due
                    ? new Date(data.due * 1000).toLocaleString()
                    : "Due now"}
                </summary>
                <h3>{m.body}</h3>
                {["Again", "Hard", "Good", "Easy"].map((x) => (
                  <button
                    key={x}
                    onClick={async () => {
                      await api("/items/" + m.id + "/review?rating=" + x, {});
                      reload();
                    }}
                  >
                    {x}
                  </button>
                ))}
              </details>
            ) : (
              md(m.body)
            )}
            {citations(m)}
            <div className="wrap">
              {kind !== "Quiz" && (
                <>
                  <button
                    onClick={() => {
                      let title = prompt("Title", m.title),
                        body = prompt("Content", m.body);
                      if (title && body) patch(m.id, { title, body });
                    }}
                  >
                    Edit
                  </button>
                  <button onClick={() => navigator.clipboard.writeText(m.body)}>
                    Copy
                  </button>
                  <button onClick={() => patch(m.id, { saved: !m.saved })}>
                    {m.saved ? "Unsave" : "Save"}
                  </button>
                  <Save
                    text={
                      "# " +
                      m.title +
                      "\n" +
                      m.body +
                      "\n" +
                      m.refs
                        .map((r: R) =>
                          r.deleted
                            ? "Source removed"
                            : r.name + " " + place(r.loc),
                        )
                        .join("\n")
                    }
                    name={kind}
                  />
                  <button onClick={() => print()}>Print / PDF</button>
                </>
              )}
              <button
                className="danger"
                onClick={async () => {
                  if (confirm("Remove this item?")) {
                    await api("/records/item/" + m.id, undefined, "DELETE");
                    reload();
                  }
                }}
              >
                Delete
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function Analysis({
  w,
  user,
  tool,
  items,
  reload,
  view,
  refresh,
  citations,
}: any) {
  const [d, D] = useState<any>(),
    [members, M] = useState<any[]>([]),
    url = "/spaces/" + w.id;
  function update() {
    if (tool === "members") {
      if (user.id === w.owner) api(url + "/members").then(M);
    } else api(url + "/exam").then(D);
  }
  useEffect(update, [items]);
  if (tool === "members")
    return (
      <div className="stack">
        <h2>Shared sources</h2>
        <p>
          Editors can add, rename or delete files. Viewers can read files.
          Personal chats, notes, attempts and schedules stay private.
        </p>
        {w.owner === user.id && (
          <>
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault();
                await api(
                  url + "/members",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
                update();
              }}
            >
              <input
                required
                type="email"
                name="email"
                placeholder="Account email"
              />
              <select name="role">
                <option>Viewer</option>
                <option>Editor</option>
              </select>
              <button className="primary">Invite in app</button>
            </form>
            {members.map((m) => (
              <div className="row" key={m.id}>
                {m.email} · {m.role} · {m.accepted ? "Active" : "Invited"}
                <button
                  onClick={async () => {
                    await api("/members/" + m.id, undefined, "DELETE");
                    update();
                  }}
                >
                  Revoke
                </button>
              </div>
            ))}
          </>
        )}
      </div>
    );
  if (!d) return <p>Reading your results…</p>;
  if (tool === "planner")
    return (
      <div className="stack">
        <h2>Study planner</h2>
        <p>
          Prioritized topics · Up to 45 minutes per block. Only tasks that fit
          before the exam are scheduled.
        </p>
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!confirm("Replace your current schedule?")) return;
            let n = await api(url + "/plan", {
              ...Object.fromEntries(new FormData(e.currentTarget)),
              utc_offset: -new Date().getTimezoneOffset(),
            });
            alert(n + " blocks scheduled");
            reload();
          }}
        >
          <label>
            Exam date
            <input name="exam" type="date" required defaultValue={w.exam} />
          </label>
          <label>
            Daily hours including breaks
            <input
              type="number"
              min=".25"
              step=".25"
              name="hours"
              defaultValue="2"
            />
          </label>
          <label>
            Start time
            <input type="time" name="start" defaultValue="09:00" />
          </label>
          <label>
            Break in minutes
            <input type="number" name="pause" defaultValue={10} />
          </label>
          <button className="primary">Generate plan</button>
        </form>
        {items
          .filter((x: R) => x.kind === "Task")
          .reverse()
          .sort((a: R, b: R) => a.body.localeCompare(b.body))
          .map((m: R) => {
            let p = m.payload;
            async function move(date: string, done: boolean) {
              await api(
                "/tasks/" + m.id + "?date=" + date + "&done=" + done,
                {},
                "PUT",
              );
              reload();
            }
            return (
              <div className="box stack" key={m.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={p.done}
                    onChange={(e) => move(m.body, e.target.checked)}
                  />{" "}
                  {m.title} · {p.start}–{p.end}
                </label>
                <input
                  aria-label="Task date"
                  type="date"
                  value={m.body}
                  onChange={(e) => move(e.target.value, p.done)}
                />
                {citations(m)}
              </div>
            );
          })}
      </div>
    );
  return (
    <div className="stack">
      <h2>{tool === "exam" ? "Exam readiness" : "Learning progress"}</h2>
      <div className="box stack">
        <h2>
          {d.readiness == null
            ? "Insufficient data"
            : d.readiness + "% estimate"}
        </h2>
        <p>
          Estimate only. Requires 10 questions, half the syllabus assessed, at
          least three topics (or all if fewer), and a plan. Weights for quiz,
          assessed topics and revision are {d.weights.join(" / ")}.
        </p>
        {[
          ["Quiz accuracy", d.performance],
          ["Materials available", d.available],
          ["Topics assessed", d.assessed],
          ["Revision completed", d.revision],
        ].map(([k, v]) => (
          <div className="row" key={k}>
            <span>{k}</span>
            {v == null ? (
              <small>No data</small>
            ) : (
              <>
                <progress max="100" value={v} />
                {v}%
              </>
            )}
          </div>
        ))}
      </div>
      <h3>Syllabus and past papers</h3>
      <p>
        Upload files as Syllabus and Past paper. Check extracted topics below,
        one per line. Matching uses exact phrases. Set your exact quiz topic to
        match for performance tracking.
      </p>
      <form
        className="stack"
        key={d.topics.map((t: R) => t.name).join()}
        onSubmit={async (e) => {
          e.preventDefault();
          await api(
            url + "/topics",
            String(new FormData(e.currentTarget).get("topics")).split("\n"),
            "PUT",
          );
          update();
        }}
      >
        <textarea
          name="topics"
          aria-label="Topics"
          defaultValue={d.topics.map((t: R) => t.name).join("\n")}
        />
        <button className="primary">Update topics</button>
      </form>
      <p>
        Priority combines paper frequency (45%), quiz gap (40%, half if
        untested) and missing materials (15%). Historical questions do not
        predict future exams.
      </p>
      {d.topics.map((t: R) => (
        <article className="box stack" key={t.name}>
          <h3>
            {t.name} · Priority {t.priority}/100
          </h3>
          <p>
            {t.refs.length ? "Found in material" : "Missing material"} ·{" "}
            {t.count
              ? t.score + "% on " + t.count + " questions"
              : "Unassessed"}{" "}
            · {t.papers}/{d.papers} papers
          </p>
          {citations(t)}
          <details>
            <summary>
              {t.questions.length} matching lines ·{" "}
              {t.questions.reduce((n: number, q: R) => n + (q.marks || 0), 0)}{" "}
              explicit marks
            </summary>
            {t.questions.map((q: R, i: number) => (
              <button key={i} onClick={() => view(q.ref)}>
                {q.ref.name} · {q.line}
              </button>
            ))}
          </details>
        </article>
      ))}
    </div>
  );
}

export function Admin() {
  let [days, S] = useState(7),
    [d, D] = useState<any>();
  function update() {
    api("/admin?days=" + days).then(D);
  }
  useEffect(update, [days]);
  return (
    <div className="stack">
      <h1>Product analytics</h1>
      <select value={days} onChange={(e) => S(Number(e.target.value))}>
        {[7, 30, 90].map((n) => (
          <option key={n} value={n}>
            Last {n} days
          </option>
        ))}
      </select>
      {d && (
        <>
          <div className="grid">
            {Object.entries(d.metrics).map(([k, v]: any) => (
              <article className="box" key={k}>
                <small>{k}</small>
                <h2>{v ?? "No data"}</h2>
              </article>
            ))}
          </div>
          <h2>Daily activity · UTC</h2>
          {Object.entries(d.daily).map(([k, v]: any) => (
            <div key={k} className="row">
              {k}
              <progress max={d.metrics.Users || 1} value={v.active} />
              {v.active} active · {v.new} new
            </div>
          ))}
          <h2>Feature events</h2>
          {Object.entries(d.events).map(([k, v]: any) => (
            <div className="row" key={k}>
              {k}
              <b>{v}</b>
            </div>
          ))}
          <h2>Feedback</h2>
          {d.feedback.map((x: R) => (
            <article key={x.id} className="box stack">
              <b>{x.category}</b>
              {x.body}
              <select
                value={x.status}
                onChange={async (e) => {
                  await api(
                    "/feedback/" + x.id,
                    { status: e.target.value },
                    "PUT",
                  );
                  update();
                }}
              >
                {[
                  "New",
                  "Reviewing",
                  "Planned",
                  "In Progress",
                  "Resolved",
                  "Declined",
                ].map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
            </article>
          ))}
        </>
      )}
    </div>
  );
}
