// Replace these non-secret identifiers and the invitation digest at deployment.
const owner = "OWNER_UID",
  seat = "STUDENT_UID",
  digest = "INVITE_SHA256";
const site = "https://your-site.example";
const headers = {
  "Access-Control-Allow-Origin": site,
  "Access-Control-Allow-Headers": "authorization,apikey,content-type",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Cache-Control": "no-store",
};
const reply = (status, body = {}) => Response.json(body, { status, headers });
const sha = async (text) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST" || req.headers.get("origin") !== site)
    return reply(403);
  try {
    const input = await req.json();
    const url = Deno.env.get("SUPABASE_URL") + "/auth/v1";
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const admin = async (method, data) =>
      fetch(url + "/admin/users" + (method === "POST" ? "" : "/" + seat), {
        method,
        headers: {
          apikey: service,
          Authorization: "Bearer " + service,
          "Content-Type": "application/json",
        },
        body: data ? JSON.stringify(data) : undefined,
        redirect: "error",
      });
    if (input.action === "apply") {
      if (
        typeof input.invite !== "string" ||
        (await sha(input.invite)) !== digest
      )
        return reply(403);
      const { password } = input;
      const email = String(input.email || "")
        .trim()
        .toLowerCase();
      if (
        !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(email) ||
        email.length > 254 ||
        typeof password !== "string" ||
        password.length < 12 ||
        new TextEncoder().encode(password).length > 72
      )
        return reply(400);
      const existing = await admin("GET");
      if (existing.status !== 404) return reply(existing.ok ? 409 : 503);
      const code = crypto
        .randomUUID()
        .replaceAll("-", "")
        .slice(0, 16)
        .toUpperCase();
      const r = await admin("POST", {
        id: seat,
        email,
        password,
        email_confirm: false,
        app_metadata: { pilot_check: await sha(code), pilot_approved: false },
      });
      if (!r.ok) return reply(r.status >= 500 ? 503 : 409);
      const user = await r.json();
      if (user.id !== seat || user.email_confirmed_at) return reply(503);
      return reply(201, { code });
    }
    const bearer = req.headers.get("Authorization");
    if (!bearer?.startsWith("Bearer ")) return reply(401);
    const auth = await fetch(url + "/user", {
      headers: {
        apikey: Deno.env.get("SUPABASE_ANON_KEY"),
        Authorization: bearer,
      },
      redirect: "error",
    });
    if (!auth.ok) return reply(401);
    const actor = await auth.json();
    if (actor.id !== owner || !actor.email_confirmed_at) return reply(403);
    const r = await admin("GET");
    if (r.status === 404) return reply(200, { state: "empty" });
    if (!r.ok) return reply(503);
    const applicant = await r.json();
    if (applicant.id !== seat || !applicant.email) return reply(503);
    const { email, app_metadata: meta } = applicant;
    if (input.action === "status")
      return reply(200, {
        email,
        state: meta.pilot_approved === true ? "approved" : "pending",
      });
    if (
      input.action !== "approve" ||
      input.email !== email ||
      meta.pilot_approved ||
      !input.code ||
      (await sha(String(input.code).trim().toUpperCase())) !== meta.pilot_check
    )
      return reply(403);
    const update = await admin("PUT", {
      email_confirm: true,
      app_metadata: { pilot_check: null, pilot_approved: true },
    });
    if (!update.ok) return reply(503);
    return reply(200, { email, state: "approved" });
  } catch {
    return reply(503);
  }
});
