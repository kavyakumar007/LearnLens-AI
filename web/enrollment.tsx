import { useState, useEffect } from "react";
import { auth, Brand } from "./client";
import pilot from "./pilot.json";

const invite =
  location.pathname === "/join"
    ? new URLSearchParams(location.hash.slice(1)).get("invite")
    : null;
if (invite) history.replaceState(null, "", "/join");
async function request(data: Record<string, string>) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    apikey: pilot.key,
  };
  if (data.action !== "apply") {
    const session = await auth?.getSession();
    if (!session?.data.session) throw Error("Sign in as the organizer first.");
    headers.Authorization = "Bearer " + session.data.session.access_token;
  }
  const r = await fetch(pilot.url + "/functions/v1/first-student", {
    method: "POST",
    headers,
    body: JSON.stringify(data),
    redirect: "error",
    cache: "no-store",
  });
  if (r.status === 409)
    throw Error(
      "This invitation or email has already been used. Contact the organizer.",
    );
  if (r.status === 400)
    throw Error(
      "Check your email and use a password of at least 12 characters and at most 72 bytes.",
    );
  if (r.status === 401 || r.status === 403)
    throw Error(
      data.action === "apply"
        ? "This invitation is invalid. Ask your organizer for the original link."
        : "Access denied. Check your organizer login and the student’s code.",
    );
  if (!r.ok)
    throw Error(
      "Enrollment is unavailable. Ask the organizer to check the request status.",
    );
  return await r.json();
}
export function Join() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [code, setCode] = useState("");
  return (
    <main className="center">
      <form
        className="box stack"
        style={{ width: "min(420px,92vw)" }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!pilot.url || !invite || busy || code) return;
          const form = e.currentTarget,
            d = new FormData(form);
          setError("");
          if (d.get("password") !== d.get("repeat"))
            return setError("Passwords don’t match.");
          setBusy(true);
          try {
            const result = await request({
              action: "apply",
              invite,
              email: String(d.get("email")),
              password: String(d.get("password")),
            });
            form.reset();
            setCode(result.code);
          } catch (e: any) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Brand />
        {code ? (
          <>
            <h2>Waiting for approval</h2>
            <p>
              Send this code to your organizer from the email address you just
              registered. Save the code before leaving this page.
            </p>
            <strong style={{ fontSize: 20, letterSpacing: 1 }}>{code}</strong>
            <p>
              Keep your password private. After approval, sign in during the
              scheduled session.
            </p>
          </>
        ) : !invite || !pilot.url ? (
          <>
            <h2>Invitation required</h2>
            <p>
              Open the full private link from your organizer to request access.
            </p>
          </>
        ) : (
          <>
            <small>STUDENT PILOT</small>
            <h2>Join LearnLens</h2>
            <p>
              Choose your own login. Your organizer will see your email and
              approve access before you can sign in.
            </p>
            <label>
              Email
              <input
                required
                type="email"
                name="email"
                autoComplete="email"
                maxLength={254}
              />
            </label>
            <label>
              Password
              <input
                required
                name="password"
                type="password"
                minLength={12}
                autoComplete="new-password"
              />
            </label>
            <small>Use at least 12 characters and a unique password.</small>
            <label>
              Confirm password
              <input
                required
                name="repeat"
                type="password"
                minLength={12}
                autoComplete="new-password"
              />
            </label>
            <button className="primary" disabled={busy}>
              {busy ? "Submitting…" : "Request access"}
            </button>
            <small>
              Use only sample study files during this pilot.{" "}
              <a href="/privacy" target="_blank" rel="noreferrer">
                Data policy
              </a>
            </small>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <a href="/login">Log in</a>
      </form>
    </main>
  );
}
export function Approvals() {
  const [record, setRecord] = useState<any>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function load() {
    setError("");
    try {
      setRecord(await request({ action: "status" }));
    } catch (e: any) {
      setError(e.message);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  return (
    <section className="box stack">
      <h2>First student</h2>
      {!record && !error && <p>Checking enrollment…</p>}
      {record?.state === "empty" && (
        <p>No request yet. Share the private link with one student.</p>
      )}
      {record?.state === "approved" && <p>Approved · {record.email}</p>}
      {record?.state === "pending" && (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const code = String(new FormData(e.currentTarget).get("code"));
            setBusy(true);
            setError("");
            try {
              setRecord(
                await request({ action: "approve", code, email: record.email }),
              );
            } catch (e: any) {
              setError(e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <strong>{record.email}</strong>
          <p>
            Only approve your expected student after receiving their code from
            this exact email address. No workspace is shared by approval.
          </p>
          <label>
            Student confirmation code
            <input required name="code" autoComplete="off" minLength={16} />
          </label>
          <label>
            <input required type="checkbox" /> I verified the sender and their
            email.
          </label>
          <button disabled={busy} className="primary">
            Approve student
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      <button type="button" onClick={load}>
        Refresh request
      </button>
    </section>
  );
}
