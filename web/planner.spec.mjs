import { test, expect } from "@playwright/test";
test.use({ channel: "chrome" });
test("schedule survives reload, stays private and signs out", async ({
  page: p,
  browser,
}) => {
  const site = process.env.ORIGIN || "http://localhost:5173";
  if (!["localhost", "127.0.0.1"].includes(new URL(site).hostname))
    throw Error("Only run against isolated local fixtures");
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  const login = async (page, name) => {
    await page.goto(site + "/signup");
    await page.locator("[name=email]").fill(name + Date.now() + "@example.com");
    await page.locator("[name=password]").fill("local-test-only-123");
    await page.getByRole("button", { name: "Get started free" }).click();
    await page.getByText("Your workspaces", { exact: true }).waitFor();
  };
  await login(p, "planner");
  await click("New workspace");
  await p.locator("[name=name]").fill("Private scheduler test");
  await click("Create workspace");
  await click("Exam readiness");
  const wid = new URL(p.url()).pathname.split("/")[2];
  await p.getByLabel("Topics", { exact: true }).fill("Deadlock\nScheduling");
  await click("Update topics");
  await p.getByText(/Deadlock · Priority/).waitFor();
  await click("Study planner");
  p.on("dialog", (d) =>
    d.type() === "alert" || d.message() === "Replace your current schedule?"
      ? d.accept()
      : d.dismiss(),
  );
  await p
    .locator("[name=exam]")
    .fill(new Date(Date.now() + 604800000).toISOString().slice(0, 10));
  await click("Generate plan");
  const task = p.getByRole("checkbox", { name: /Study · Deadlock/ });
  if (!(await task.isChecked())) await task.click();
  await expect(task).toBeChecked();
  await p.reload();
  await expect(task).toBeChecked();
  const other = await browser.newPage();
  await login(other, "second");
  const path = site + "/api/v1/spaces/" + wid;
  expect((await other.request.get(path + "/items")).status()).toBe(404);
  expect((await other.request.get(site + "/api/v1/admin")).status()).toBe(403);
  await other.close();
  await p.goto(site + "/dashboard");
  await p.getByTitle("Log out", { exact: true }).click();
  await p.waitForURL(site + "/");
  expect((await p.request.get(site + "/api/v1/me")).status()).toBe(401);
});
