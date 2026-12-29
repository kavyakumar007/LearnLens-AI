import { send } from "./transport";
export const base =
  (import.meta.env.VITE_API_ORIGIN || "").replace(/\/$/, "") + "/api/v1";
export async function api(
  path: string,
  body?: any,
  method = body === undefined ? "GET" : "POST",
  headers: any = {},
) {
  const r = await send(base + path, {
    credentials: "include",
    method,
    headers: { "X-Lens": "1", "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    let d = await r.json().catch(() => ({}));
    throw Error(
      typeof d.detail === "string"
        ? d.detail
        : d.detail?.[0]?.msg || "Request failed (" + r.status + ")",
    );
  }
  return r.json();
}
// Public pages and the invitation form work even while the laptop is asleep.
const publicRoute = ["/", "/demo", "/terms", "/privacy", "/join"].includes(
  location.pathname.replace(/\/+$/, "") || "/",
);
async function loadConfig() {
  if (publicRoute || import.meta.env.VITE_SAMPLE) return {};
  try {
    const res = await send(base + "/config", {
      credentials: "include",
      headers: { "X-Lens": "1" },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return { offline: true };
    const data = await res.json();
    if (typeof data?.url !== "string") return { offline: true };
    return data;
  } catch {
    return { offline: true };
  }
}
export const config = await loadConfig();
export const auth = config.url
  ? (await import("@supabase/supabase-js")).createClient(config.url, config.key)
      .auth
  : null;
export function go(path: string) {
  history.pushState(null, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}
export function Brand() {
  return (
    <a className="brand" href="/">
      <img width="35" src="/lens.svg" alt="" />
      LearnLens <b>AI</b>
    </a>
  );
}
export function Login({ page }: { page: string }) {
  let signup = page === "signup",
    forgot = page === "forgot-password",
    reset = page === "reset-password";
  if (config.invite_only && (signup || forgot || reset))
    return (
      <div className="center">
        <Brand />
        <p>
          This session is invitation only. Contact the organizer for access or
          password help.
        </p>
        <a href="/login">Log in</a>
      </div>
    );
  if ((forgot || reset) && !auth)
    return (
      <div className="center">
        <Brand />
        <p>Account recovery requires hosted authentication.</p>
        <a href="/login">Return to login</a>
      </div>
    );
  return (
    <div className="center">
      <form
        className="box stack"
        onSubmit={async (e) => {
          e.preventDefault();
          let { email, password } = Object.fromEntries(
            new FormData(e.currentTarget),
          ) as any;
          try {
            if (auth) {
              const r = forgot
                ? await auth.resetPasswordForEmail(email, {
                    redirectTo: location.origin + "/reset-password",
                  })
                : reset
                  ? await auth.updateUser({ password })
                  : signup
                    ? await auth.signUp({ email, password })
                    : await auth.signInWithPassword({ email, password });
              if (r.error) throw r.error;
              if (forgot || (signup && !(await auth.getSession()).data.session))
                return alert("Check your email to continue.");
              location.href = "/dashboard";
              return;
            }
            await api("/session", { email, password, signup });
            location.href = "/dashboard";
          } catch (err: any) {
            alert(err.message);
          }
        }}
      >
        <Brand />
        <h2>
          {signup
            ? "Create your account"
            : forgot
              ? "Recover account"
              : reset
                ? "New password"
                : "Welcome back"}
        </h2>
        {!reset && (
          <label>
            Email
            <input required type="email" name="email" />
          </label>
        )}
        {!forgot && (
          <label>
            Password
            <input type="password" name="password" required minLength={8} />
          </label>
        )}
        <button className="primary">
          {signup
            ? "Get started free"
            : forgot
              ? "Send reset email"
              : reset
                ? "Save password"
                : "Log in"}
        </button>
        {auth && config.google && (
          <button
            type="button"
            onClick={() =>
              auth.signInWithOAuth({
                provider: "google",
                options: { redirectTo: location.origin + "/dashboard" },
              })
            }
          >
            Continue with Google
          </button>
        )}
        {auth && !config.invite_only && !signup && (
          <a href="/forgot-password">Forgot password?</a>
        )}
        {!config.invite_only && (
          <a href={signup ? "/login" : "/signup"}>
            {signup ? "Already registered? Log in" : "Create an account"}
          </a>
        )}
        {!auth && (
          <small>
            Local development · Use a test email and unique password. Email
            recovery requires Supabase.
          </small>
        )}
      </form>
    </div>
  );
}
