import { test, expect } from "@playwright/test";
test.use({ channel: "chrome" });
test("sample works without an API and offline login offers recovery", async ({
  page,
}) => {
  const origin = process.env.ORIGIN || "http://localhost:5173";
  let requests = 0;
  await page.route("**/api/v1/**", (route) => {
    requests++;
    return route.fulfill({ status: 503, body: "offline" });
  });
  await page.goto(origin + "/");
  await page.getByText("Explore demo", { exact: true }).click();
  await page.getByRole("button", { name: /PDF · Page 7/ }).click();
  await expect(page.getByText("Page 7 · Deadlock conditions")).toBeVisible();
  expect(requests).toBe(0);
  await page.goto(origin + "/login");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await page.getByText("Explore demo", { exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Interactive demo" }),
  ).toBeVisible();
  expect(requests).toBe(1);
});
test("private learning journey", async ({ page: p }) => {
  test.setTimeout(180000);
  let errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  const shot = async (name) => {
    if (process.env.SHOT)
      await p.screenshot({
        path: process.env.SHOT + name + ".png",
        animations: "disabled",
      });
  };
  await p.goto((process.env.ORIGIN || "http://localhost:5173") + "/");
  await p.getByText("Start learning.", { exact: true }).waitFor();
  await p.evaluate(() => document.fonts.ready);
  await shot("home");
  await p.getByText("Explore demo").click();
  await p.getByText("Practice quiz").click();
  await p.getByText("Circular wait", { exact: true }).click();
  await expect(p.getByText(/Correct\. Following/)).toBeVisible();
  p.on("dialog", async (d) => {
    console.log(d.message());
    await d.accept();
  });
  const click = async (text) =>
    p.getByText(text, { exact: true }).first().click({ timeout: 12000 });
  await p.goto((process.env.ORIGIN || "http://localhost:5173") + "/signup");
  await p.locator("[name=email]").fill("study" + Date.now() + "@example.com");
  await p.locator("[name=password]").fill("testing123");
  await click("Get started free");
  await p.getByText("Your workspaces", { exact: true }).waitFor();
  await shot("dashboard");
  await p.getByLabel("Theme").selectOption("dark");
  await p.reload();
  await expect(p.locator("html")).toHaveAttribute("data-theme", "dark");
  await click("New workspace");
  await p.locator("[name=name]").fill("Operating Systems");
  await click("Create workspace");
  await p
    .locator("input[type=file]")
    .setInputFiles([process.env.PDF, process.env.LIVE_VIDEO]);
  await expect(p.getByText("2 sources", { exact: true })).toBeVisible({
    timeout: 90000,
  });
  await p.getByRole("checkbox", { name: /demo.mp4/ }).uncheck();
  await expect(p.getByText("1 source", { exact: true })).toBeVisible();
  await p.getByRole("checkbox", { name: /demo.mp4/ }).check();
  await shot("dark");
  await p.getByLabel("Theme").selectOption("light");
  await p.locator("textarea").fill("What is deadlock?");
  await p.locator("textarea").press("Enter");
  await p.locator(".chip").first().waitFor({ timeout: 50000 });
  const more = p.locator(".references summary").first();
  if (await more.count()) {
    await expect(p.locator(".references details[open]")).toHaveCount(0);
    await more.click();
    await expect(p.locator(".references details .chip").first()).toBeVisible();
  }
  await p.locator(".chip").filter({ hasText: "Page 2" }).first().click();
  await expect(p.getByText("Page 2 of 2")).toBeVisible();
  await expect(p.locator('canvas[aria-label="PDF page 2"]')).toBeVisible();
  const ink = () =>
    p.locator("canvas").evaluate((c) =>
      c
        .getContext("2d")
        .getImageData(0, 0, c.width, c.height)
        .data.reduce((n, x, i) => n + (i % 4 === 0 && x < 150 ? 1 : 0), 0),
    );
  const second = await ink();
  expect(second).toBeGreaterThan(100);
  await shot("citation");
  await click("Previous");
  await expect(p.locator('canvas[aria-label="PDF page 1"]')).toBeVisible();
  const first = await ink();
  expect(first).toBeGreaterThan(100);
  expect(first).not.toBe(second);
  await p.keyboard.press("Escape");
  await p.locator(".chip").filter({ hasText: "demo.mp4" }).first().click();
  await expect
    .poll(() => p.locator("video").evaluate((v) => v.readyState))
    .toBeGreaterThan(0);
  const timestamp = await p
    .locator("video")
    .evaluate((v) => Number(v.src.split("#t=")[1]));
  expect(timestamp).toBeGreaterThan(0);
  await expect
    .poll(() => p.locator("video").evaluate((v) => v.currentTime))
    .toBeCloseTo(timestamp, 1);
  console.log("video seek", timestamp);
  await p.keyboard.press("Escape");
  await p.reload();
  await p.locator(".chip").first().waitFor();
  await shot("workspace");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await p.locator(".chip").first().waitFor();
  await shot("phone");
  for (const width of [320, 390, 768, 920, 1280]) {
    await p.setViewportSize({ width, height: 844 });
    for (const selector of ["html", ".chat header", ".reading", ".compose"]) {
      expect(
        await p
          .locator(selector)
          .evaluate((el) => el.scrollWidth - el.clientWidth),
        selector + " at " + width,
      ).toBeLessThanOrEqual(1);
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByTitle("Study tools", { exact: true }).click();
  await click("Study notes");
  await p.setViewportSize({ width: 1280, height: 820 });
  await p.reload();
  await p.locator("[name=topic]").waitFor();
  await p.locator("[name=topic]").fill("deadlock");
  await click("Generate notes");
  await p.getByText("Export Markdown", { exact: true }).last().waitFor();
  await click("Practice quiz");
  await p.locator("[name=topic]").fill("deadlock");
  await p.locator("[name=count]").fill("1");
  await click("Generate quiz");
  await p.locator("input[type=radio]").first().check({ timeout: 30000 });
  await click("Submit quiz");
  await p
    .getByText(/Correct answer/)
    .first()
    .waitFor();
  await click("Flashcards");
  await click("Make a card manually");
  await p.locator("[name=front]").fill("Define circular wait");
  await p
    .locator("[name=back]")
    .fill("A cycle of processes waiting for resources.");
  await click("Add card");
  await p
    .getByText(/Flip card/)
    .first()
    .click();
  await click("Good");
  await expect(p.getByText(/Flip card.*Due now/)).toHaveCount(0);
  await click("Exam readiness");
  await p.getByLabel("Topics", { exact: true }).fill("Deadlock\nScheduling");
  await click("Update topics");
  await p.getByText(/Deadlock · Priority/).waitFor();
  await click("Study planner");
  await p
    .locator("[name=exam]")
    .fill(new Date(Date.now() + 604800000).toISOString().slice(0, 10));
  await click("Generate plan");
  await p
    .getByText(/Study · Deadlock/)
    .first()
    .waitFor();
  await shot("planner");
  await click("Progress");
  await p.getByText("Quiz accuracy").first().waitFor();
  await shot("progress");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await p.getByText("Quiz accuracy").first().waitFor();
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await shot("mobile-progress");
  await p.goto((process.env.ORIGIN || "http://localhost:5173") + "/");
  await p.getByText("Start learning.", { exact: true }).waitFor();
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  if (process.env.SHOT)
    await p.screenshot({ path: process.env.SHOT + "mobile.png" });
  await p.setViewportSize({ width: 1360, height: 900 });
  if (process.env.SHOT)
    await p.screenshot({ path: process.env.SHOT + "landing.png" });
  expect(errors).toEqual([]);
});
