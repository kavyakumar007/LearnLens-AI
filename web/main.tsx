import { useState as state, useEffect as effect, useRef } from "react";
import { send as requestApi, dnsFailure } from "./transport";
import { Join, Approvals } from "./enrollment";
import { createRoot } from "react-dom/client";
import { api, base, config, auth, go, Brand, Login } from "./client";
import {
  Download,
  BookOpen,
  Plus,
  UploadCloud,
  FileText,
  Video,
  ChevronDown,
  PanelLeft,
  PanelRight,
  ArrowUp,
  Copy,
  Bookmark,
  ThumbsUp,
  ThumbsDown,
  RefreshCw,
  Settings,
  LogOut,
  MessagesSquare,
  Sparkles,
  Layers,
  ClipboardList,
  Brain,
  CalendarDays,
  ChartColumn,
  NotebookPen,
  Search,
  ArrowRight,
  SunMoon,
  X,
  Trash2,
  House,
  History,
  Ellipsis,
  GraduationCap,
} from "lucide-react";
import { lazy, Suspense } from "react";
const Answer = lazy(() => import("./answer"));
import "@fontsource-variable/inter";
import "./style.css";
import "./campus.css";
const Pdf = lazy(() => import("./pdf"));
import { Study, Admin } from "./study";
import { Landing } from "./landing";
type Row = Record<string, any>;
const $ = document.documentElement;
function theme() {
  $.dataset.theme =
    localStorage.theme && localStorage.theme !== "system"
      ? localStorage.theme
      : matchMedia("(prefers-color-scheme:dark)").matches
        ? "dark"
        : "light";
}
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", theme);
theme();
function fail(e: any) {
  const toast = document.getElementById("notice");
  if (!toast) return;
  toast.innerText = String(e.message || e);
  toast.hidden = false;
  clearTimeout(Number(toast.dataset.timer));
  toast.dataset.timer = String(setTimeout(() => (toast.hidden = true), 7000));
}
window.onunhandledrejection = (e) => fail(e.reason);
function Focus({ user, open, create }: any) {
  let recent = user.threads[0];
  let next = user.stats?.tasks[0];
  let first = user.spaces.find((w: Row) => !w.archived);
  return (
    <section className="focus">
      <div>
        <small>
          <SunMoon />{" "}
          {new Date().toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </small>
        <h1>
          {next
            ? "Up next: " + next.title
            : first
              ? "Pick up where you left off"
              : "Your study space"}
        </h1>
        <p>
          {next
            ? next.date
            : recent
              ? recent.title
              : first
                ? first.name
                : "Give each subject a home for your notes, lectures and practice."}
        </p>
        <button
          onClick={() =>
            next
              ? open(next.wid, "/planner")
              : recent
                ? open(recent.wid, "/chat/" + recent.id)
                : first
                  ? open(first.id)
                  : go("/demo")
          }
        >
          {next
            ? "View plan"
            : recent
              ? "Resume chat"
              : first
                ? "Open workspace"
                : "Explore a sample"}
          <ArrowRight />
        </button>
      </div>
      <img src="/studio.svg" alt="" />
    </section>
  );
}
export function Save({ text, name }: { text: string; name: string }) {
  return (
    <a
      className="exportLink"
      aria-label="Export Markdown"
      title="Export Markdown"
      download={name + ".md"}
      href={"data:text/markdown;charset=utf-8," + encodeURIComponent(text)}
    >
      <Download aria-hidden="true" /> <span>Export Markdown</span>
    </a>
  );
}
function Theme() {
  return (
    <select
      aria-label="Theme"
      defaultValue={localStorage.theme || "system"}
      onChange={(e) => {
        localStorage.theme = e.target.value;
        theme();
      }}
    >
      <option value="system">System</option>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
    </select>
  );
}
function App() {
  const [path, set] = state(location.pathname),
    [user, U] = state<Row | null>(null),
    [loading, L] = state(true),
    [compact, C] = state(false),
    [search, S] = state(""),
    [sort, T] = state(false),
    [edit, E] = state<Row | null>(null);
  const [, page, id, tool] = path.split("/");
  async function refresh() {
    try {
      U(await api("/me"));
    } catch (e: any) {
      if (
        e.message === "Please sign in" ||
        e.message === "Pilot access required"
      )
        U(null);
      else fail(e);
    } finally {
      L(false);
    }
  }
  effect(() => {
    window.onpopstate = () => {
      set(location.pathname);
      S("");
      C(false);
      window.scrollTo(0, 0);
    };
    const listener = auth?.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED" && session) {
        setTimeout(
          () =>
            api("/exchange", {}, "POST", {
              Authorization: "Bearer " + session.access_token,
            }).catch(() => {
              U(null);
              fail("Your session has expired. Sign in again.");
            }),
          0,
        );
      }
      if (event === "SIGNED_OUT") {
        U(null);
        void api("/session", undefined, "DELETE").catch(() => {});
      }
    });
    async function boot() {
      if (
        config.offline ||
        !page ||
        ["terms", "privacy", "demo"].includes(page)
      ) {
        L(false);
        return;
      }
      if (auth) {
        let s = (await auth.getSession()).data.session;
        if (!s) {
          L(false);
          return;
        }
        if (page !== "reset-password")
          await api("/exchange", {}, "POST", {
            Authorization: "Bearer " + s.access_token,
          });
      }
      await refresh();
    }
    boot().catch((e) => {
      fail(e);
      L(false);
    });
    return () => listener?.data.subscription.unsubscribe();
  }, []);
  effect(() => {
    if (
      user?.sources.some((f: Row) => !["Ready", "Failed"].includes(f.status))
    ) {
      let t = setTimeout(refresh, 1800);
      return () => clearTimeout(t);
    }
  }, [user]);
  if (!page || ["demo", "terms", "privacy"].includes(page))
    return <Landing page={page} />;
  if (config.offline)
    return (
      <div className="center">
        <section className="box stack" role="status">
          <Brand />
          <h2>We can’t reach your workspace</h2>
          <p>
            Check your connection or try again during the scheduled study
            session. You can still explore the sample lesson.
          </p>
          <button className="primary" onClick={() => location.reload()}>
            Try again
          </button>
          <a href="/demo">Explore demo</a>
        </section>
      </div>
    );
  if (loading)
    return (
      <div className="center" role="status">
        Opening your workspace…
      </div>
    );
  if (!user || page === "reset-password") return <Login page={page} />;
  const spaces: Row[] = user.spaces,
    w = spaces.find((x) => x.id === id),
    files: Row[] = user.sources,
    threads: Row[] = user.threads;
  const nav = (p: string, icon: any, label: string) => (
    <button
      className={page === p ? "active" : ""}
      onClick={() => go("/" + p)}
      title={label}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
  const open = (id: string, t = "") => go("/workspace/" + id + t);
  const links = (
    <>
      <Brand />
      {nav("dashboard", <House />, "Dashboard")}
      {nav("history", <History />, "History")}
      {nav("bookmarks", <Bookmark />, "Bookmarks")}
      {spaces.length > 0 && (
        <button title="New workspace" onClick={() => E({})}>
          <Plus />
          <span>New workspace</span>
        </button>
      )}
      <button onClick={() => go("/workspaces")}>All & archived</button>
      {spaces
        .filter((x) => !x.archived)
        .map((x) => (
          <button key={x.id} onClick={() => open(x.id)}>
            <BookOpen color={x.color} />
            <span>{x.name}</span>
          </button>
        ))}
      <div style={{ flex: 1 }} />
      {user.admin && nav("admin", <ChartColumn />, "Analytics")}
      {nav("feedback", <MessagesSquare />, "Feedback")}
      {nav("settings", <Settings />, "Settings")}
      <button
        title="Log out"
        onClick={async () => {
          await api("/session", undefined, "DELETE");
          await auth?.signOut();
          location.href = "/";
        }}
      >
        <LogOut />
        <span>Log out</span>
      </button>
    </>
  );
  if (w)
    return (
      <Room
        key={id}
        {...{ w, user, refresh, tool }}
        edit={() => E(w)}
        modal={edit && form()}
      />
    );
  function form() {
    if (!edit) return null;
    return (
      <Modal close={() => E(null)}>
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            let data: any = Object.fromEntries(new FormData(e.currentTarget));
            if (data.goal)
              await api(
                "/me",
                { goal: data.goal, consent: user?.consent },
                "PUT",
              );
            let key = await api(
              "/spaces" + (edit.id ? "/" + edit.id : ""),
              { ...edit, ...data },
              edit.id ? "PUT" : "POST",
            );
            E(null);
            await refresh();
            if (key) open(key);
          }}
        >
          <h2>{edit.id ? "Workspace settings" : "New workspace"}</h2>
          {!spaces.length && (
            <label>
              Your objective (optional)
              <select name="goal">
                <option value="">Choose a goal</option>
                {[
                  "Exam preparation",
                  "Understand concepts",
                  "Revision",
                  "Practice",
                  "Organize resources",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          )}
          {["name", "subject", "description", "exam", "color", "icon"].map(
            (k) => (
              <label key={k}>
                {k === "exam" ? "Exam date" : k}
                <input
                  name={k}
                  required={k === "name"}
                  defaultValue={edit[k] || (k === "color" ? "#5146df" : "")}
                  type={
                    k === "exam" ? "date" : k === "color" ? "color" : "text"
                  }
                />
              </label>
            ),
          )}
          <button className="primary">
            {edit.id ? "Save changes" : "Create workspace"}
          </button>
          {edit.id && (
            <button
              type="button"
              className="danger"
              onClick={async () => {
                if (confirm("Delete workspace and all its material?")) {
                  await api("/spaces/" + edit.id, undefined, "DELETE");
                  E(null);
                  go("/dashboard");
                  refresh();
                }
              }}
            >
              Delete workspace
            </button>
          )}
        </form>
      </Modal>
    );
  }
  const matches = (x: string) => x.toLowerCase().includes(search.toLowerCase());
  return (
    <div className={"shell " + (compact ? "compact" : "")}>
      <nav>{links}</nav>
      <main>
        <header>
          <button aria-label="Toggle menu" onClick={() => C(!compact)}>
            <PanelLeft />
          </button>
          <div className="grow" />
          <Theme />
          <button onClick={() => go("/settings")}>{user.email}</button>
        </header>
        <section className="content stack">
          {page === "dashboard" && (
            <Focus user={user} open={open} create={() => E({})} />
          )}
          {page === "admin" ? (
            <Admin />
          ) : page === "feedback" ? (
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault();
                let f = e.currentTarget;
                await api("/feedback", Object.fromEntries(new FormData(f)));
                f.reset();
                alert("Thank you. Feedback saved.");
              }}
            >
              <h1>Share feedback</h1>
              <select name="category">
                {[
                  "General",
                  "Bug",
                  "Feature request",
                  "Incorrect citation",
                  "Inaccurate answer",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <textarea
                required
                name="body"
                placeholder="What happened? Leave out private study material."
              />
              <button className="primary">Submit feedback</button>
            </form>
          ) : page === "settings" ? (
            <>
              <h1>Account settings</h1>
              {user.admin && config.enrollment && <Approvals />}
              {user.email}
              <p>
                {user.plan.id} · {user.usage}/{user.plan.asks} daily tutor
                requests ·{" "}
                {Math.round(
                  (files
                    .filter(
                      (x) =>
                        spaces.find((w) => w.id === x.wid)?.owner === user.id,
                    )
                    .reduce((n, x) => n + x.size, 0) /
                    1048576) *
                    100,
                ) / 100}
                /{user.plan.mb} MB owned storage
              </p>
              <p>Model · {config.provider}</p>
              <label>
                <input
                  type="checkbox"
                  checked={user.consent}
                  onChange={async (e) => {
                    await api(
                      "/me",
                      { goal: user.goal, consent: e.target.checked },
                      "PUT",
                    );
                    refresh();
                  }}
                />{" "}
                Allow the configured cloud model to receive questions and
                selected excerpts
              </label>
              <button
                className="danger"
                onClick={async () => {
                  if (
                    confirm(
                      "Erase all app data? Hosted authentication identity must be removed separately.",
                    )
                  ) {
                    await api("/me", undefined, "DELETE");
                    await auth?.signOut();
                    location.href = "/";
                  }
                }}
              >
                Erase my app data
              </button>
            </>
          ) : (
            <>
              <div className="row">
                <h1>
                  {page === "history"
                    ? "Conversation history"
                    : page === "bookmarks"
                      ? "Saved answers"
                      : "Your workspaces"}
                </h1>
                <button className="primary" onClick={() => E({})}>
                  <Plus />
                  New workspace
                </button>
              </div>
              <div className="row finder">
                <Search />
                <input
                  aria-label="Search"
                  placeholder="Search"
                  value={search}
                  onChange={(e) => S(e.target.value)}
                />
                {page !== "bookmarks" && (
                  <button onClick={() => T(!sort)}>
                    {sort ? "A–Z" : "Recent"}
                  </button>
                )}
              </div>
              {user.invitations
                .filter((m: Row) => !m.accepted)
                .map((m: Row) => (
                  <button
                    key={m.id}
                    onClick={async () => {
                      await api("/accept/" + m.id, {});
                      refresh();
                    }}
                  >
                    Accept workspace invitation · {m.role}
                  </button>
                ))}
              {page === "bookmarks" ? (
                <Bookmarks spaces={spaces} search={search} />
              ) : (
                <>
                  {page !== "history" && (
                    <div className="grid">
                      {!spaces.length && (
                        <div className="box stack">
                          <GraduationCap />
                          <h2>What are you studying?</h2>
                          <p>
                            Start with one subject, then add your first lecture
                            or a set of notes.
                          </p>
                          <small>
                            PDF · DOCX · PPTX · MP4 · Audio · Images
                          </small>
                        </div>
                      )}
                      {spaces
                        .filter(
                          (x) =>
                            matches(x.name + x.subject) &&
                            (!x.archived || page === "workspaces"),
                        )
                        .sort(
                          (a, b) =>
                            Number(b.pinned) - Number(a.pinned) ||
                            (sort
                              ? a.name.localeCompare(b.name)
                              : b.created - a.created),
                        )
                        .map((x) => {
                          let f = files.filter((y) => y.wid === x.id);
                          return (
                            <article
                              key={x.id}
                              className="box course"
                              style={{ borderTopColor: x.color }}
                            >
                              <button
                                className="title"
                                onClick={() => open(x.id)}
                              >
                                <BookOpen color={x.color} />
                                {x.icon !== "Book" && x.icon} {x.name}
                              </button>
                              <p>
                                {x.subject} {x.exam && " · Exam " + x.exam}
                              </p>
                              <small>
                                {f.filter((y) => y.status === "Ready").length}/
                                {f.length} ready ·{" "}
                                {threads.filter((y) => y.wid === x.id).length}{" "}
                                chats
                              </small>
                              {x.owner === user.id && (
                                <div className="row">
                                  {["pinned", "archived"].map((k, i) => (
                                    <button
                                      key={k}
                                      onClick={async () => {
                                        await api(
                                          "/spaces/" + x.id,
                                          { ...x, [k]: !x[k] },
                                          "PUT",
                                        );
                                        refresh();
                                      }}
                                    >
                                      {i
                                        ? x[k]
                                          ? "Restore"
                                          : "Archive"
                                        : x[k]
                                          ? "Unpin"
                                          : "Pin"}
                                    </button>
                                  ))}
                                  <button
                                    aria-label="Edit workspace"
                                    onClick={() => E(x)}
                                  >
                                    <Settings />
                                  </button>
                                </div>
                              )}
                            </article>
                          );
                        })}
                    </div>
                  )}
                  {page === "dashboard" && user.stats && spaces.length > 0 && (
                    <>
                      <h3>Learning activity</h3>
                      <div className="wrap">
                        <span>
                          {user.stats.questions} answers · {user.stats.due}{" "}
                          cards due ·{" "}
                          {user.stats.score == null
                            ? "No quiz attempts"
                            : user.stats.score + "% mean quiz score"}
                        </span>
                        <a href="/settings">
                          {user.usage} / {user.plan.asks} tutor requests today
                        </a>
                      </div>
                      {user.stats.tasks.map((t: Row, i: number) => (
                        <button key={i} onClick={() => open(t.wid, "/planner")}>
                          {t.date} · {t.title}
                        </button>
                      ))}
                    </>
                  )}
                  <h3>Recent conversations</h3>
                  {!threads.length && (
                    <p>Your first question will appear here.</p>
                  )}
                  {threads
                    .filter((t) => matches(t.title))
                    .sort(
                      (a, b) =>
                        Number(b.pinned) - Number(a.pinned) ||
                        (sort
                          ? a.title.localeCompare(b.title)
                          : b.created - a.created),
                    )
                    .map((t) => (
                      <div className="row" key={t.id}>
                        <button onClick={() => open(t.wid, "/chat/" + t.id)}>
                          {t.title}
                        </button>
                        <button
                          onClick={async () => {
                            await api(
                              "/threads/" + t.id,
                              { ...t, pinned: !t.pinned },
                              "PUT",
                            );
                            refresh();
                          }}
                        >
                          {t.pinned ? "Unpin" : "Pin"}
                        </button>
                      </div>
                    ))}
                  {page !== "history" && (
                    <>
                      <h3>Recent sources</h3>
                      {files.slice(0, 6).map((f) => (
                        <button key={f.id} onClick={() => open(f.wid)}>
                          <FileText />
                          {f.name} · {f.status}
                        </button>
                      ))}
                    </>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </main>
      {form()}
    </div>
  );
}
function Bookmarks({ spaces, search }: any) {
  let [all, A] = state<Row[]>([]);
  effect(() => {
    Promise.all(spaces.map((x: Row) => api("/spaces/" + x.id + "/items"))).then(
      (x) => A(x.flat().filter((m) => m.saved)),
    );
  }, []);
  return (
    <>
      {all
        .filter((m) => m.title.toLowerCase().includes(search.toLowerCase()))
        .map((m) => (
          <button
            key={m.id}
            onClick={() =>
              go(
                "/workspace/" +
                  m.wid +
                  "/" +
                  (m.thread
                    ? "chat/" + m.thread
                    : m.kind === "Card"
                      ? "cards"
                      : "notes"),
              )
            }
          >
            {m.title}
          </button>
        ))}
      {!all.length && <p>Bookmark an answer to keep it here.</p>}
    </>
  );
}
export function Modal({ children, close }: any) {
  const ref = useRef<HTMLDialogElement>(null);
  effect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <button
        className="close"
        style={{ float: "right" }}
        aria-label="Close"
        onClick={close}
      >
        <X />
      </button>
      {children}
    </dialog>
  );
}
export function md(text: string) {
  return (
    <Suspense fallback={<p>{text}</p>}>
      <Answer text={text} />
    </Suspense>
  );
}
import { place, passageGroups } from "./display";
export { place };
function Viewer({ v, close }: any) {
  let url = base + "/files/" + v.sid,
    l = v.loc || {},
    [parts, P] = state<Row[]>([]);
  effect(() => {
    api("/files/" + v.sid + "/text")
      .then(P)
      .catch(() =>
        P([
          {
            id: "missing",
            loc: {},
            body: "This source is no longer available.",
          },
        ]),
      );
  }, [v.sid]);
  return (
    <Modal close={close}>
      <h3>
        {v.name} · {place(l)}
      </h3>
      {v.ext === "pdf" ? (
        <Suspense fallback={<p role="status">Loading document…</p>}>
          <Pdf url={url} initial={l.page || 1} />
        </Suspense>
      ) : ["mp4", "mov", "webm", "mkv", "wav", "m4a", "mp3"].includes(v.ext) ? (
        <>
          <video
            crossOrigin="use-credentials"
            controls
            src={url + "#t=" + (l.start || 0)}
            onLoadedMetadata={(e) =>
              (e.currentTarget.currentTime = l.start || 0)
            }
          />
          <small>Speech transcript only · Visuals were not analyzed</small>
        </>
      ) : ["jpg", "jpeg", "png"].includes(v.ext) ? (
        <img width="100%" src={url} />
      ) : null}
      <blockquote>{v.text || parts[0]?.body}</blockquote>
      <a href={url} download={v.name}>
        Download original
      </a>
      <details>
        <summary>Extracted text · OCR and speech may contain errors</summary>
        {parts.map((p) => (
          <p key={p.id}>
            {place(p.loc)} · {p.body}
          </p>
        ))}
      </details>
    </Modal>
  );
}

const tools: any = {
  notes: [NotebookPen, "Study notes"],
  quiz: [ClipboardList, "Practice quiz"],
  cards: [Layers, "Flashcards"],
  exam: [GraduationCap, "Exam readiness"],
  planner: [CalendarDays, "Study planner"],
  progress: [ChartColumn, "Progress"],
  members: [MessagesSquare, "Members"],
};
function Room({ w, user, refresh, tool, edit, modal }: any) {
  const prefix = "/spaces/" + w.id,
    link = "/workspace/" + w.id,
    thread = location.pathname.split("/")[4],
    files: Row[] = user.sources.filter((x: Row) => x.wid === w.id),
    ready = files.filter((f) => f.status === "Ready"),
    threads: Row[] = user.threads.filter((t: Row) => t.wid === w.id);
  const [left, L] = state(innerWidth > 900),
    [right, R] = state(innerWidth > 1050),
    [excluded, E] = state<string[]>([]),
    [search, S] = state(""),
    [kind, K] = state("Notes"),
    [items, I] = state<Row[]>([]),
    [viewer, V] = state<any>(),
    [input, Q] = state(""),
    [partial, P] = state(""),
    [ask, A] = state(""),
    [general, G] = state(false),
    [uploads, U] = state<Row>({}),
    [menu, M] = state<any>();
  const canEdit =
    w.owner === user.id ||
    user.invitations.some(
      (i: Row) => i.wid === w.id && i.accepted && i.role === "Editor",
    );
  const previous = useRef("");
  if (thread) previous.current = thread;
  const controller = useRef<AbortController | null>(null),
    end = useRef<HTMLDivElement>(null);
  const selected = ready
      .map((f) => f.id)
      .filter((id) => !excluded.includes(id)),
    messages = items.filter((m) => m.thread === thread).reverse();
  async function reload() {
    I(await api(prefix + "/items"));
    await refresh();
  }
  effect(() => {
    reload();
  }, [thread]);
  effect(() => () => controller.current?.abort(), []);
  effect(() => {
    end.current?.scrollIntoView();
  }, [partial, items, ask]);
  function upload(list: FileList | null) {
    Array.from(list || []).forEach((file) => {
      function attempt(n: number) {
        let xhr = new XMLHttpRequest(),
          data = new FormData();
        data.append("file", file);
        xhr.open(
          "POST",
          base + prefix + "/files?kind=" + encodeURIComponent(kind),
        );
        xhr.responseType = "json";
        xhr.withCredentials = true;
        xhr.setRequestHeader("X-Lens", "1");
        xhr.upload.onprogress = (e) =>
          U((u) => ({
            ...u,
            [file.name]: Math.round((e.loaded / e.total) * 100) + "%",
          }));
        xhr.onloadend = () => {
          if (
            n < 3 &&
            dnsFailure(xhr.status, xhr.getResponseHeader("x-vercel-error"))
          ) {
            setTimeout(() => attempt(n + 1), 500 * (n + 1));
            return;
          }
          U((u) => ({
            ...u,
            [file.name]:
              xhr.status === 200
                ? ""
                : xhr.responseType === "json"
                  ? xhr.response?.detail ||
                    "Upload failed. Check your connection."
                  : "Upload failed",
          }));
          refresh();
        };
        xhr.send(data);
      }
      attempt(0);
    });
  }
  async function send(question: string) {
    if (ask || !question.trim()) return;
    if (!general && !selected.length)
      return fail("Select a ready source first.");
    A(question);
    Q("");
    P("");
    controller.current = new AbortController();
    try {
      const r = await requestApi(base + prefix + "/chat", {
        credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Lens": "1" },
        body: JSON.stringify({ question, selected, thread, general }),
        signal: controller.current.signal,
      });
      if (!r.ok)
        throw Error(
          (await r.json().catch(() => ({}))).detail ||
            "Connection failed. Check your history before retrying.",
        );
      let completed = false;
      let reader = r.body!.pipeThrough(new TextDecoderStream()).getReader(),
        buf = "",
        key = "";
      while (true) {
        let x = await reader.read();
        if (x.done) {
          if (!completed)
            throw Error(
              "Connection interrupted. Check your history before retrying.",
            );
          break;
        }
        buf += x.value;
        let lines = buf.split("\n");
        buf = lines.pop()!;
        for (let line of lines) {
          let d = JSON.parse(line);
          if (d.error) throw Error(d.error);
          if (d.thread) key = d.thread;
          if (d.status) P(d.status);
          if (d.token && !general) P("");
          if (d.token) P((t) => t + d.token);
          if (d.done) {
            completed = true;
            go(link + "/chat/" + key);
            await reload();
          }
        }
      }
    } catch (e: any) {
      Q(question);
      if (e.name !== "AbortError") fail(e);
    } finally {
      A("");
      P("");
    }
  }
  async function patch(id: string, d: Row) {
    await api("/items/" + id, d, "PUT");
    reload();
  }
  function citations(m: Row, group = false) {
    if (!m.refs?.length) return null;
    const render = (i: number) => {
      const r = m.refs[i];
      return r.deleted ? (
        <small key={i}>[{i + 1}] Source removed</small>
      ) : (
        <button
          className="chip"
          key={i}
          onClick={() => {
            V(r);
            if (m.kind === "Answer") patch(m.id, { click: true });
          }}
        >
          <span className="sourceNumber">{i + 1}</span>
          <span>
            {r.name} · {place(r.loc)}
          </span>
        </button>
      );
    };
    if (!group)
      return (
        <div className="wrap">
          {m.refs.map((_: Row, i: number) => render(i))}
        </div>
      );
    const { primary, extra, cited } = passageGroups(
      m.body || "",
      m.refs.length,
    );
    return (
      <section className="references">
        <small>{cited ? "Cited in this answer" : "Source passage"}</small>
        <div className="wrap">{primary.map(render)}</div>
        {extra.length > 0 && (
          <details>
            <summary>
              {extra.length} more {extra.length === 1 ? "passage" : "passages"}
            </summary>
            <div className="wrap">{extra.map(render)}</div>
          </details>
        )}
      </section>
    );
  }
  let current = threads.find((t) => t.id === thread);
  return (
    <div className="room">
      <header>
        <a href="/dashboard" className="roomLogo" aria-label="Dashboard">
          <img src="/lens.svg" alt="" width="33" />
        </a>
        <button title="Dashboard" onClick={() => go("/dashboard")}>
          <House />
        </button>
        <button
          title="Sources"
          onClick={() => {
            L(!left);
            if (innerWidth < 901) R(false);
          }}
        >
          <PanelLeft />
          <span className="panelName">Sources</span>
        </button>
        <strong className="grow">{w.name}</strong>
        <Theme />
        {w.owner === user.id && (
          <button title="Workspace settings" onClick={edit}>
            <Settings />
          </button>
        )}
        <button
          title="Study tools"
          onClick={() => {
            R(!right);
            if (innerWidth < 901) L(false);
          }}
        >
          <span className="panelName">Study tools</span>
          <PanelRight />
        </button>
      </header>
      <div className="panels">
        {left && (
          <aside className="stack">
            <h3>Sources · {files.length}</h3>
            {canEdit ? (
              <>
                <select
                  aria-label="Source category"
                  value={kind}
                  onChange={(e) => K(e.target.value)}
                >
                  {[
                    "Notes",
                    "Lecture",
                    "Syllabus",
                    "Past paper",
                    "Book",
                    "Assignment",
                    "Practice",
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <label
                  className="drop"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    upload(e.dataTransfer.files);
                  }}
                >
                  <UploadCloud /> Add sources
                  <input
                    type="file"
                    multiple
                    onChange={(e) => {
                      upload(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>
              </>
            ) : (
              <small>Shared materials · View only</small>
            )}
            {Object.entries(uploads).map(
              ([n, x]) =>
                x && (
                  <small key={n}>
                    {n} · {x}
                  </small>
                ),
            )}
            <input
              placeholder="Search sources"
              value={search}
              onChange={(e) => S(e.target.value)}
            />
            <label>
              <input
                type="checkbox"
                checked={!!ready.length && selected.length === ready.length}
                onChange={(e) =>
                  E(e.target.checked ? [] : ready.map((x) => x.id))
                }
              />{" "}
              All ready sources
            </label>
            {files
              .filter((f) =>
                f.name.toLowerCase().includes(search.toLowerCase()),
              )
              .map((f) => (
                <div key={f.id}>
                  <div className="row file">
                    <input
                      type="checkbox"
                      aria-label={f.name}
                      disabled={f.status !== "Ready"}
                      checked={selected.includes(f.id)}
                      onChange={(e) =>
                        E(
                          e.target.checked
                            ? excluded.filter((x) => x !== f.id)
                            : [...excluded, f.id],
                        )
                      }
                    />
                    <button onClick={() => V({ ...f, sid: f.id })}>
                      {f.seconds ? <Video /> : <FileText />}
                      {f.name}
                    </button>
                    {canEdit && (
                      <button
                        aria-label={"Manage " + f.name}
                        onClick={() => M(f)}
                      >
                        <Ellipsis />
                      </button>
                    )}
                  </div>
                  <small>
                    {f.kind} · {f.status} {f.error}
                  </small>
                </div>
              ))}
            <h3>Conversations</h3>
            {threads.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  go(link + "/chat/" + t.id);
                  if (innerWidth < 901) L(false);
                }}
              >
                {t.title}
              </button>
            ))}
          </aside>
        )}
        <section className="chat">
          <header>
            <button
              onClick={() =>
                go(
                  tool && tools[tool] && previous.current
                    ? link + "/chat/" + previous.current
                    : link,
                )
              }
            >
              <MessagesSquare />
              {tool && tools[tool] ? "Back to chat" : "New chat"}
            </button>
            {current && (
              <>
                <button
                  className="threadName"
                  title={"Rename conversation: " + current.title}
                  onClick={async () => {
                    let title = prompt("Rename", current.title);
                    if (title) {
                      await api("/threads/" + thread, { title }, "PUT");
                      refresh();
                    }
                  }}
                >
                  {current.title}
                </button>
                <button
                  title="Delete conversation"
                  onClick={async () => {
                    if (confirm("Delete conversation?")) {
                      await api(
                        "/records/thread/" + thread,
                        undefined,
                        "DELETE",
                      );
                      previous.current = "";
                      go(link);
                      reload();
                    }
                  }}
                >
                  <Trash2 />
                </button>
                <Save
                  name="Chat"
                  text={messages
                    .map((m) => m.title + "\n" + m.body)
                    .join("\n\n")}
                />
              </>
            )}
          </header>
          {tools[tool] ? (
            <div className="scroll">
              <Study
                key={tool}
                {...{
                  tool,
                  w,
                  items,
                  files,
                  selected,
                  reload,
                  patch,
                  citations,
                  user,
                  refresh,
                }}
                view={V}
              />
            </div>
          ) : (
            <>
              <div className="scroll">
                <div className="reading">
                  {!messages.length && !ask && (
                    <div className="welcome stack">
                      <img className="mini" src="/studio.svg" alt="" />
                      <h2>
                        {ready.length
                          ? "What would you like to learn?"
                          : "Bring your material to life"}
                      </h2>
                      <p>
                        {ready.length
                          ? "Ask a question or start with a suggestion."
                          : "Open Sources and add a document or lecture. Ready files are selected automatically."}
                      </p>
                      {!ready.length && canEdit && (
                        <button
                          className="primary"
                          onClick={() => {
                            L(true);
                            R(false);
                            setTimeout(
                              () =>
                                document
                                  .querySelector<HTMLInputElement>(
                                    ".drop input",
                                  )
                                  ?.click(),
                              0,
                            );
                          }}
                        >
                          <UploadCloud />
                          Choose files
                        </button>
                      )}
                      {ready.length > 0 &&
                        [
                          "Summarize the main concepts in these sources",
                          "Explain the hardest concept step by step",
                          "Suggest exam questions from these sources",
                        ].map((x) => (
                          <button
                            className="suggest"
                            key={x}
                            onClick={() => Q(x)}
                          >
                            {x}
                            <ArrowRight />
                          </button>
                        ))}
                    </div>
                  )}
                  {messages.map((m) => (
                    <article key={m.id}>
                      <div className="bubble">{m.title}</div>
                      <h4>
                        <Sparkles />{" "}
                        {m.payload.general ? "General AI" : "LearnLens AI"}
                      </h4>
                      {md(m.body)}
                      {m.payload.related && m.refs[0]?.text ? (
                        <>
                          <small>Related passage · check the original</small>
                          <blockquote>{m.refs[0].text}</blockquote>
                        </>
                      ) : null}
                      {citations(m, true)}
                      <div className="wrap answerActions">
                        {[
                          [
                            Copy,
                            "Copy",
                            () => navigator.clipboard.writeText(m.body),
                          ],
                          [
                            Bookmark,
                            "Bookmark",
                            () => patch(m.id, { saved: !m.saved }),
                            m.saved,
                          ],
                          [
                            ThumbsUp,
                            "Helpful",
                            () => patch(m.id, { vote: 1 }),
                            m.vote === 1,
                          ],
                          [
                            ThumbsDown,
                            "Unhelpful",
                            () => patch(m.id, { vote: -1 }),
                            m.vote === -1,
                          ],
                          [RefreshCw, "Regenerate", () => send(m.title)],
                        ].map(([Icon, label, fn, active]: any) => (
                          <button
                            className={active ? "active" : ""}
                            key={label}
                            title={label}
                            onClick={fn}
                          >
                            <Icon />
                          </button>
                        ))}
                      </div>
                    </article>
                  ))}
                  {ask && (
                    <>
                      <div className="bubble">{ask}</div>
                      {md(partial || "Reading…")}
                    </>
                  )}
                  <div ref={end} />
                </div>
              </div>
              <div className="compose">
                <textarea
                  aria-label="Message"
                  placeholder="Ask about your material…"
                  rows={Math.min(7, input.split("\n").length + 1)}
                  value={input}
                  onChange={(e) => Q(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send(input);
                    }
                  }}
                />
                <div className="row">
                  <small>
                    {general
                      ? "No source grounding"
                      : selected.length +
                        (selected.length === 1 ? " source" : " sources")}
                  </small>
                  <label>
                    <input
                      type="checkbox"
                      checked={general}
                      onChange={(e) => G(e.target.checked)}
                    />{" "}
                    General AI
                  </label>
                  <button
                    className="primary"
                    title={ask ? "Stop" : "Send"}
                    disabled={
                      !ask && (!input.trim() || (!general && !selected.length))
                    }
                    onClick={() =>
                      ask ? controller.current?.abort() : send(input)
                    }
                  >
                    {ask ? <X /> : <ArrowUp />}
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
        {right && (
          <aside className="stack">
            <h3>Study tools</h3>
            {Object.entries(tools).map(([k, [Icon, title]]: any, i) => (
              <button
                key={k}
                className={"tool t" + i + (tool === k ? " active" : "")}
                onClick={() => {
                  go(link + "/" + k);
                  if (innerWidth < 901) R(false);
                }}
              >
                <Icon />
                {title}
              </button>
            ))}
            <h3>Saved outputs</h3>
            {!items.some((m) => ["Notes", "Quiz", "Card"].includes(m.kind)) && (
              <small>
                Notes, quizzes and cards you create will appear here.
              </small>
            )}
            {items
              .filter((m) => ["Notes", "Quiz", "Card"].includes(m.kind))
              .slice(0, 8)
              .map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    go(
                      link +
                        "/" +
                        (
                          { Notes: "notes", Quiz: "quiz", Card: "cards" } as any
                        )[m.kind],
                    );
                    if (innerWidth < 901) R(false);
                    setTimeout(
                      () =>
                        document
                          .getElementById("output-" + m.id)
                          ?.scrollIntoView({ block: "start" }),
                      100,
                    );
                  }}
                >
                  {m.title}
                </button>
              ))}
          </aside>
        )}
      </div>
      {viewer && <Viewer v={viewer} close={() => V(null)} />}
      {modal}
      {menu && (
        <Modal close={() => M(null)}>
          <h3>{menu.name}</h3>
          <p>
            {menu.ext} · {menu.size} bytes
          </p>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              await api(
                "/files/" + menu.id,
                Object.fromEntries(new FormData(e.currentTarget)),
                "PUT",
              );
              M(null);
              refresh();
            }}
          >
            <input name="name" defaultValue={menu.name} />
            <select name="kind" defaultValue={menu.kind}>
              {[
                "Notes",
                "Lecture",
                "Syllabus",
                "Past paper",
                "Book",
                "Practice",
                "Assignment",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <button>Save changes</button>
          </form>
          <button
            onClick={async () => {
              await api("/files/" + menu.id, { retry: true }, "PUT");
              M(null);
              refresh();
            }}
          >
            Retry / reindex
          </button>
          <button
            className="danger"
            onClick={async () => {
              if (
                confirm(
                  "Remove source and embeddings? Generated answers and study material remain.",
                )
              ) {
                await api("/files/" + menu.id, undefined, "DELETE");
                M(null);
                refresh();
              }
            }}
          >
            Delete source
          </button>
        </Modal>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  import.meta.env.VITE_SAMPLE ? (
    <Landing page="preview" />
  ) : location.pathname === "/join" ? (
    <Join />
  ) : (
    <App />
  ),
);
