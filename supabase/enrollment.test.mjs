import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

test("one reserved student, confirmed only by the organizer with the matching code", async () => {
  let serve, account;
  const Deno = { env: { get: () => "stub" }, serve: (f) => (serve = f) };
  async function fakeFetch(url, { method, headers, body }) {
    if (url.endsWith("/user"))
      return Response.json({
        id: headers.Authorization === "Bearer owner" ? "owner" : "other",
        email_confirmed_at: "today",
      });
    if (method === "GET")
      return account
        ? Response.json(account)
        : Response.json({}, { status: 404 });
    const obj = JSON.parse(body);
    if (method === "POST") {
      assert.equal(obj.id, "student");
      assert.equal(obj.email_confirm, false);
      account = {
        id: obj.id,
        email: obj.email,
        app_metadata: obj.app_metadata,
      };
    }
    if (method === "PUT") {
      assert.equal(obj.email_confirm, true);
      account.app_metadata = obj.app_metadata;
    }
    return Response.json(account);
  }
  const impl = readFileSync(
    new URL("./functions/first-student/index.js", import.meta.url),
    "utf8",
  )
    .replace("OWNER_UID", "owner")
    .replace("STUDENT_UID", "student")
    .replace(
      "INVITE_SHA256",
      createHash("sha256").update("private").digest("hex"),
    );
  new Function("Deno", "fetch", impl)(Deno, fakeFetch);
  const call = (data, identity = "") =>
    serve(
      new Request("https://example.org", {
        method: "POST",
        headers: {
          origin: "https://your-site.example",
          authorization: identity ? "Bearer " + identity : "",
        },
        body: JSON.stringify(data),
      }),
    );
  const apply = {
    action: "apply",
    invite: "private",
    email: "sample@example.com",
    password: "only-test-input",
  };
  assert.equal((await call({ ...apply, invite: "wrong" })).status, 403);
  assert.equal((await call({ action: "status" })).status, 401);
  const result = await call(apply);
  assert.equal(result.status, 201);
  const { code } = await result.json();
  assert.equal((await call(apply)).status, 409);
  assert.equal(
    (await (await call({ action: "status" }, "owner")).json()).state,
    "pending",
  );
  const approval = { action: "approve", code, email: apply.email };
  assert.equal((await call(approval, "student")).status, 403);
  assert.equal(
    (await call({ ...approval, code: "wrong" }, "owner")).status,
    403,
  );
  assert.equal((await call(approval, "owner")).status, 200);
  assert.equal(account.app_metadata.pilot_approved, true);
  assert.equal((await call(approval, "owner")).status, 403);
});
