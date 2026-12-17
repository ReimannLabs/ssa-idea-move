import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { chromium } from "playwright";

test("private workspace, public surveys, file library and CSV import", async (t) => {
  const dir = mkdtempSync(tmpdir() + "/portal-"),
    password = randomUUID();
  const child = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: "31547",
      ADMIN_PASSWORD: password,
      DATA_DIR: dir,
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(() => {
    child.kill();
    rmSync(dir, { recursive: true, force: true });
  });
  await Promise.race([
    once(child.stdout, "data"),
    once(child, "exit").then(() => {
      throw Error("Server exited");
    }),
  ]);
  const base = "http://localhost:31547";
  const browser = await chromium.launch(
    process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {},
  );
  t.after(() => browser.close());
  const home = await browser.newPage();
  await home.clock.install();
  await home.goto(base);
  await home.getByLabel("Pause slideshow").waitFor();
  assert.ok(
    await home
      .locator(".slide")
      .evaluateAll(
        (images) =>
          images.length === 3 &&
          images.every((image) => image.naturalWidth > 0),
      ),
  );
  const current = () => home.locator(".slide.current").getAttribute("src");
  await home.clock.fastForward(6100);
  assert.equal(await current(), "/hero/2.jpg");
  await home.getByLabel("Pause slideshow").click();
  await home.clock.fastForward(6100);
  assert.equal(await current(), "/hero/2.jpg");
  await home.getByLabel("Play slideshow").click();
  await home.clock.fastForward(6100);
  assert.equal(await current(), "/hero/3.jpg");
  await home.clock.fastForward(6100);
  assert.equal(await current(), "/hero/1.jpg");
  assert.equal(
    await home.locator(".slide.previous").getAttribute("src"),
    "/hero/3.jpg",
  );
  await home.emulateMedia({ reducedMotion: "reduce" });
  await home.getByLabel("Play slideshow").waitFor();
  await home.clock.fastForward(6100);
  assert.equal(await current(), "/hero/1.jpg");
  for (const path of ["/", "/updates"]) {
    await home.goto(base + path);
    await home.getByText("No updates yet.").waitFor();
    assert.equal(await home.locator(".card").count(), 0);
  }
  for (const slug of ["space", "planning"]) {
    await home.goto(base + "/updates/" + slug);
    await home.getByText("Page unavailable").waitFor();
  }
  await home.close();
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const fill = (name, value) => page.locator("[name=" + name + "]").fill(value);
  await page.goto(base + "/admin");
  await fill("password", password);
  await click("Sign in");
  await click("New project");
  await fill("title", "private");
  await fill("text", "internal");
  await click("Save");
  await page.getByText("internal").waitFor();
  await click("Surveys");
  await click("New survey");
  await fill("title", "Space");
  await fill("text", "Ideas");
  await page.getByLabel("Question text").fill("What matters?");
  await click("Add question");
  await page.getByLabel("Question text").last().fill("Which space?");
  await page.getByLabel("Answer format").last().selectOption("choice");
  await page.getByLabel(/Choices/).fill("Studio\nLibrary");
  await click("Save");
  await page.getByText("Edit").waitFor();
  assert.deepEqual(await (await fetch(base + "/api/public")).json(), []);
  await click("Edit");
  await page.locator("[name=published]").check();
  await click("Save");
  const url = await page.getByText("View published page").getAttribute("href");
  const id = url.split("/").pop();
  assert.equal((await fetch(base + "/api/admin/live/" + id)).status, 401);
  const popup = page.waitForEvent("popup");
  await page.getByText("Live view").click();
  const live = await popup;
  live.setDefaultTimeout(6500);
  await live.getByRole("heading", { name: "Which space?" }).waitFor();
  assert.equal(await live.locator(".qr a").getAttribute("href"), base + url);
  await live.locator(".qr svg").waitFor();
  await live.locator("progress[value='0']").first().waitFor();
  const student = await browser.newPage();
  await student.goto(base + url);
  await student.fill("textarea", "Quiet room");
  await student.getByText("Next", { exact: true }).click();
  assert.equal(
    await student.evaluate(() => document.activeElement.tagName),
    "LEGEND",
  );
  const motion = () =>
    student
      .locator(".prompt")
      .evaluate((el) => getComputedStyle(el).animationName);
  assert.equal(await motion(), "step");
  await student.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await motion(), "none");
  await student.getByLabel("Studio").check();
  await student.getByText("Back", { exact: true }).click();
  assert.equal(await student.inputValue("textarea"), "Quiet room");
  await student.getByText("Next", { exact: true }).click();
  assert.ok(await student.getByLabel("Studio").isChecked());
  await student.getByText("Submit response").click();
  await student.getByText("Thank you!").waitFor();
  await live.locator("progress[value='1']").waitFor();
  const totals = await (
    await page.request.get(base + "/api/admin/live/" + id)
  ).json();
  assert.equal(totals.charts[0].bars[0].count, 1);
  assert.ok(!JSON.stringify(totals).includes("Quiet room"));
  await live.getByLabel("Question to display").selectOption("");
  await live.locator("progress").first().waitFor({ state: "detached" });
  await live.close();
  await click("Review data");
  await page.locator("progress[value='1']").waitFor();
  await click("Response table");
  await page.locator("td").getByText("Quiet room").waitFor();
  const download = page.waitForEvent("download");
  await click("Export CSV");
  const csv = readFileSync(await (await download).path());
  assert.deepEqual(parse(csv, { bom: true }), [
    ["Response", "What matters?", "Which space?"],
    ["1", "Quiet room", "Studio"],
  ]);
  await page.reload();
  await click("Responses");
  await page.getByText(/Quiet room/).waitFor();
  for (const [tab, action, name, content] of [
    ["Responses", "Import CSV", "ideas.csv", "Where?\nLibrary"],
    ["Files", "Upload file", "private.txt", "notes"],
  ]) {
    await click(tab);
    await click(action);
    await page.setInputFiles("input[type=file]", {
      name,
      mimeType: "text/plain",
      buffer: Buffer.from(content),
    });
    await click(tab === "Files" ? "Upload" : "Import");
    await page.getByText(name).waitFor();
  }
  const link = base + (await page.getByText("Download").getAttribute("href"));
  assert.equal((await fetch(link)).status, 401);
  assert.equal(await (await page.request.get(link)).text(), "notes");
  assert.equal((await fetch(base + "/api/admin")).status, 401);
  assert.equal(
    (await fetch(base + "/api/respond", { method: "POST" })).status,
    403,
  );
  assert.equal((await (await fetch(base + "/api/public")).json()).length, 1);
  await click("Updates");
  await click("New update");
  await fill("title", "Room plans");
  await fill("text", "Meeting notes");
  await page.locator("[name=published]").check();
  await click("Save");
  await page.getByText("View published page").waitFor();
  for (const path of ["/", "/updates"]) {
    await student.goto(base + path);
    await student.getByText("Room plans").waitFor();
    assert.equal(await student.locator(".card").count(), 1);
  }
  await click("Sign out");
  await page.getByText("Coordinator sign in").waitFor();
});

test("historical columns, repeated labels and skipped choices stay distinct", async () => {
  const { summarize } = await import("./results.js");
  const choice = { label: "Room", type: "choice", options: "Studio\nLibrary" };
  const { fields, charts, rows } = summarize(
    [choice, choice],
    [
      {
        questions: ["Retired", "Room", "Room"],
        answers: ["old", "Studio", "Library"],
      },
      { questions: ["Room", "Room"], answers: ["", "Studio"] },
    ],
  );
  assert.deepEqual(
    fields.map((f) => f.label),
    ["Room", "Room (2)", "Retired"],
  );
  assert.equal(rows[0].get(fields[2].key), "old");
  assert.deepEqual(
    charts.map((c) => c.bars.map((b) => b.count)),
    [
      [1, 0],
      [1, 1],
    ],
  );
});
