// Isolated local fixture only. Run with a fresh disposable DB and LOCAL_ADMIN=owner@example.com.
const { chromium } = require("@playwright/test");
const crypto = require("node:crypto");
const origin = "http://127.0.0.1:18962";
const id = crypto.randomUUID().slice(0, 8);
let phase = "startup",
  browser;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function log(s) {
  console.log(s);
}
function verify(ok) {
  if (!ok) throw Error("assertion");
}
const created = [];
async function api(u, method, endpoint, body, expected = 200) {
  const opt = {
    method,
    headers: { "X-Lens": "1" },
    maxRedirects: 0,
    timeout: 25000,
  };
  if (body?.multipart) opt.multipart = body.multipart;
  else if (body !== undefined) opt.data = body;
  for (let n = 0; ; n++) {
    const r = await u.p.request.fetch(origin + "/api/v1/" + endpoint, opt);
    if (
      n < 3 &&
      r.status() === 502 &&
      r.headers()["x-vercel-error"] === "DNS_HOSTNAME_NOT_FOUND"
    ) {
      await sleep(750);
      continue;
    }
    if (r.status() !== expected) {
      log(
        "Unexpected status " +
          r.status() +
          " instead of " +
          expected +
          " during " +
          phase,
      );
      throw Error("status");
    }
    if (expected !== 200) return;
    if (endpoint.startsWith("files/") && !endpoint.endsWith("/text"))
      return r.text();
    return r.json();
  }
}
const get = (u, path, status = 200) => api(u, "GET", path, undefined, status);
const post = (u, path, body, status = 200) =>
  api(u, "POST", path, body, status);
async function login(role, email) {
  phase = role + " sign-in";
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  const u = { p, role, email };
  await p.goto(origin + "/signup", {
    waitUntil: "domcontentloaded",
  });
  await p.locator("input[name=email]").waitFor();
  await p.locator("input[name=email]").fill(email);
  await p.locator("input[name=password]").fill(crypto.randomUUID());
  await p.getByRole("button", { name: "Get started free" }).click();
  await p
    .getByText("Your workspaces", { exact: true })
    .waitFor({ timeout: 30000 });
  const profile = await get(u, "me");
  verify(
    profile.email.toLowerCase() === email &&
      profile.admin === (role === "organizer"),
  );
  u.id = profile.id;
  await p.goto(origin + "/demo", { waitUntil: "domcontentloaded" });
  log("PASS " + role + " identity and role");
  return u;
}
async function fixture(u) {
  phase = u.role + " synthetic materials";
  u.name = "Privacy QA " + u.role + " " + id;
  u.w = await post(u, "spaces", { name: u.name });
  verify(/^[a-f0-9]{32}$/.test(u.w));
  created.push(u);
  u.root = "spaces/" + u.w;
  u.marker = crypto.randomUUID();
  u.file = await post(u, u.root + "/files", {
    multipart: {
      file: {
        name: "sample-" + id + ".txt",
        mimeType: "text/plain",
        buffer: Buffer.from("Study material " + u.marker),
      },
    },
  });
  u.card = await post(u, u.root + "/cards", {
    front: "Private prompt",
    back: u.marker,
  });
  verify((await get(u, "files/" + u.file)).includes(u.marker));
  verify((await get(u, u.root + "/items")).some((x) => x.id === u.card));
  for (let i = 0; i < 18; i++) {
    if (
      (await get(u, "files/" + u.file + "/text")).some((x) =>
        x.body.includes(u.marker),
      )
    )
      break;
    if (i === 17) throw Error("worker");
    await sleep(1500);
  }
  log("PASS " + phase + " processed and visible to owner");
}
async function isolated(u, other) {
  phase = u.role + " private workspace boundaries";
  const me = await get(u, "me");
  verify(
    !me.spaces.some((s) => s.id === other.w) &&
      !me.sources.some((s) => s.id === other.file),
  );
  for (const path of [
    other.root + "/items",
    other.root + "/exam",
    other.root + "/members",
    "files/" + other.file,
    "files/" + other.file + "/text",
  ])
    await get(u, path, 404);
  await api(u, "PUT", other.root, { name: "Synthetic change" }, 404);
  await api(u, "PUT", "items/" + other.card, { saved: true }, 404);
  log(
    "PASS " +
      phase +
      " including file, extracted text, items, members, exam and edits",
  );
}
async function main() {
  const emails = ["owner@example.com", "learner@example.com"];
  verify(emails.length === 2 && emails[0] !== emails[1]);
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const owner = await login("organizer", emails[0]);
  const student = await login("student", emails[1]);
  verify(owner.id !== student.id);
  phase = "student admin denial";
  await get(student, "admin", 403);
  log("PASS student denied admin access");
  let member;
  try {
    await fixture(owner);
    await fixture(student);
    await isolated(student, owner);
    await isolated(owner, student);
    phase = "unaccepted invitation";
    member = await post(owner, owner.root + "/members", {
      role: "Viewer",
      email: student.email,
    });
    await get(student, "files/" + owner.file, 404);
    log("PASS pending invitation does not grant access");
    phase = "viewer access";
    await post(student, "accept/" + member, {});
    verify((await get(student, "files/" + owner.file)).includes(owner.marker));
    verify(
      !(await get(student, owner.root + "/items")).some(
        (x) => x.id === owner.card,
      ),
    );
    await api(
      student,
      "PUT",
      "files/" + owner.file,
      { name: "Synthetic change" },
      404,
    );
    await get(student, owner.root + "/members", 404);
    log(
      "PASS Viewer can read shared source but cannot edit it, read owner cards or manage members",
    );
    phase = "revoke viewer";
    await api(owner, "DELETE", "members/" + member);
    member = null;
    await isolated(student, owner);
    log("PASS immediate revocation in same student session");
  } finally {
    const original = phase;
    for (const u of created.reverse()) {
      phase = "remove " + u.role + " test workspace";
      await api(u, "DELETE", u.root);
      await get(u, u.root + "/items", 404);
      await get(u, "files/" + u.file, 404);
      log("PASS " + phase);
    }
    phase = original;
  }
  for (const u of [student, owner]) {
    phase = u.role + " logout";
    await u.p.goto(origin + "/dashboard", { waitUntil: "domcontentloaded" });
    await u.p.getByTitle("Log out", { exact: true }).click();
    await u.p.waitForURL(origin + "/", { waitUntil: "commit" });
    await get(u, "me", 401);
    log("PASS " + phase);
  }
  log("PASS isolation journey completed");
}
main()
  .catch(() => {
    log("STOPPED during " + phase + ". No password is needed in chat.");
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
  });
