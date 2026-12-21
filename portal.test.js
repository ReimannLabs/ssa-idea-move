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
      APP_REVISION: "abcdef123",
      RELEASE_NOTE: "Example deployment",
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
  await home.locator(".hero").waitFor();
  assert.equal(await home.locator(".slide").count(), 0);
  const testPhoto = dir + "/1.jpg";
  await (
    await import("sharp")
  )
    .default("public/idea.webp")
    .resize(1200, 800)
    .jpeg()
    .toFile(testPhoto);
  for (const path of ["/", "/updates"]) {
    await home.goto(base + path);
    await home.getByText("No updates yet.").waitFor();
    assert.equal(await home.locator(".card").count(), 0);
  }
  for (const slug of ["space", "planning"]) {
    await home.goto(base + "/updates/" + slug);
    await home.getByText("Page unavailable").waitFor();
  }
  assert.equal(
    (await home.request.get(base + "/api/admin/space")).status(),
    401,
  );
  await home.close();
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const fill = (name, value) => page.locator("[name=" + name + "]").fill(value);
  await page.goto(base + "/admin");
  await page.locator(".loginPhoto").waitFor();
  assert.equal(await page.locator(".loginPhoto img").count(), 0);
  await fill("password", password);
  await click("Sign in");
  await click("Floorplans");
  await page.getByText("Or paste layout data").click();
  await fill("code", "incorrect");
  await click("Import layout");
  await page.getByText("Check the layout file and try again.").waitFor();
  assert.equal(
    await (await page.request.get(base + "/api/admin/space")).json(),
    null,
  );
  await click("Floorplan (Experimental)");
  await click("+ New building");
  await page.getByLabel("Building name").fill("Practice wing");
  const drawing = page.locator(".labStudio svg[aria-label='Building plan']");
  async function gridPoint(x, y) {
    return drawing.evaluate(
      (svg, [x, y]) => {
        const p = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM());
        return [p.x, p.y];
      },
      [x, y],
    );
  }
  await drawing.scrollIntoViewIfNeeded();
  await page.mouse.move(...(await gridPoint(5, 5)));
  await page.mouse.down();
  await page.mouse.move(...(await gridPoint(35, 25)));
  await page.mouse.up();
  await click("Window");
  await page.mouse.click(...(await gridPoint(16, 5)));
  await click("Room");
  await page.mouse.move(...(await gridPoint(35, 5)));
  await page.mouse.down();
  await page.mouse.move(...(await gridPoint(55, 25)));
  await page.mouse.up();
  await page.keyboard.press("Control+a");
  await click("Merge rooms");
  const doorOption = (name, value) =>
    page.getByRole("combobox", { name, exact: true }).selectOption(value);
  await click("Door");
  await doorOption("Place on wall", "center");
  await page.mouse.click(...(await gridPoint(20, 25)));
  await doorOption("Door style", "doubleGlass");
  await doorOption("Swing direction", "out");
  await page.getByLabel("Width (ft)", { exact: true }).fill("6");
  assert.equal(
    await page.getByLabel("Offset (ft)", { exact: true }).inputValue(),
    "22",
  );
  await click("Opening");
  await page.mouse.click(...(await gridPoint(55, 11)));
  await doorOption("Alignment", "quarter");
  await click("Select");
  await page.mouse.click(...(await gridPoint(30, 25)));
  assert.equal(
    await page
      .getByRole("combobox", { name: "Door style", exact: true })
      .inputValue(),
    "doubleGlass",
  );
  await click("Copy floor");
  await click("Cutout");
  await page.mouse.move(...(await gridPoint(10, 10)));
  await page.mouse.down();
  await page.mouse.move(...(await gridPoint(20, 20)));
  await page.mouse.up();
  await page.keyboard.press("Delete");
  await page
    .getByText("Remove cutout", { exact: true })
    .waitFor({ state: "detached" });
  await page.keyboard.press("Control+z");
  await page.getByText("Remove cutout", { exact: true }).waitFor();

  await click("Save to library");
  await click("Designs");
  await click("New design");
  await page.locator(".planPicker [name=title]").fill("Trial");
  await click("Create project");
  await click("2D");
  await click("Add Flush toilet");
  await page.getByLabel("Active floor").selectOption("1");
  await click("Add Wash station");
  await click("Back to projects");
  await page.locator(".planCards").waitFor();
  const getLab = async (path = "") =>
    (await page.request.get(base + "/api/admin/lab" + path)).json();
  const [building] = await getLab();
  assert.equal(building.levels[0].rooms[0].w, 50);
  assert.equal(building.levels[1].cutouts.length, 1);
  assert.equal(building.levels[0].rooms[0].openings[0].type, "glass");
  const [, door, passage] = building.levels[0].rooms[0].openings;
  assert.deepEqual(
    [door.start, door.width, door.style, door.swing],
    [22, 6, "doubleGlass", "out"],
  );
  assert.deepEqual([passage.type, passage.start], ["passage", 3]);
  const labPath = "/" + building.id + "/designs";
  const [lastDesign] = await getLab(labPath);
  assert.deepEqual(
    (await getLab(labPath + "/" + lastDesign.id)).levels.map(
      (l) => l.objects[0].kind,
    ),
    ["wc", "basin"],
  );
  await click("Projects");
  await click("New project");
  await fill("title", "private");
  await fill("text", "internal");
  await click("Save");
  await page.getByText("internal").waitFor();
  async function exportRecords() {
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: /Export JSON/ }).click();
    return JSON.parse(readFileSync(await (await pending).path(), "utf8"))
      .records;
  }
  await click("Feature requests");
  await click("New request");
  await page.getByLabel("Title", { exact: true }).fill("Room filters");
  await page.getByLabel("Description", { exact: true }).fill("Filter by room");
  await click("Submit request");
  await page.getByText("Room filters", { exact: true }).waitFor();
  assert.equal((await exportRecords())[0].title, "Room filters");
  await click("Complete and archive");
  await page.getByText("No requests here yet.").waitFor();
  await click("Archive");
  await click("Restore");
  await page.getByText("No requests here yet.").waitFor();
  await page.evaluate(() =>
    window.dispatchEvent(
      new ErrorEvent("error", { error: new TypeError("private message") }),
    ),
  );
  await click("Errors");
  await page.getByText("Browser · TypeError").first().waitFor();
  assert.ok(!JSON.stringify(await exportRecords()).includes("private message"));
  await click("Surveys");
  await click("New survey");
  await fill("title", "Space");
  await fill("text", "Ideas");
  await page.getByLabel("Question text").fill("What matters?");
  await page
    .getByLabel("Question description")
    .fill("Describe your ideal room.");
  await page.getByLabel("Survey header image").setInputFiles(testPhoto);
  await page.locator(".picture img").first().waitFor();
  await page.getByText("Question images").click();
  await page.getByLabel("Section heading image").setInputFiles(testPhoto);
  await page.locator(".picture img").nth(1).waitFor();
  await page
    .getByLabel("Question image", { exact: true })
    .setInputFiles(testPhoto);
  await click("Use crop");
  await page.locator(".picture img").nth(2).waitFor();
  await click("Add question");
  await page.getByLabel("Question text").last().fill("Which space?");
  await page.getByLabel("Answer format").last().selectOption("choice");
  await page.getByLabel("Option 1", { exact: true }).fill("Studio");
  await page.getByLabel("Option 2", { exact: true }).fill("Library");
  await page.getByText("Choice images", { exact: true }).click();
  await page.locator("summary").filter({ hasText: "Studio" }).click();
  await page.getByLabel("Studio image asset").selectOption("computer");
  await page.locator("summary").filter({ hasText: "Library" }).click();
  await page
    .getByLabel("Library image", { exact: true })
    .setInputFiles(testPhoto);
  await click("Use crop");
  await page.locator(".picture img").nth(3).waitFor();
  let submitted = false;
  page.on("request", (r) => {
    if (r.url().endsWith("/api/respond")) submitted = true;
  });
  await click("Preview survey");
  const trial = page.locator(".trial");
  await trial.getByText("Describe your ideal room.").waitFor();
  await trial.locator(".squarePrompt").evaluate((img) => img.decode());
  await trial.locator("textarea").fill("Trial");
  await click("Next");
  await trial.getByLabel("Studio").check();
  await click("Finish preview");
  await trial.getByText("Preview complete").waitFor();
  await click("Back to editor");
  assert.equal(submitted, false);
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
  await student.locator(".squarePrompt").waitFor();
  assert.equal(await student.locator(".surveyBanner").count(), 2);
  await student.locator(".squarePrompt").evaluate((img) => img.decode());

  await student.fill("textarea", "Quiet room");
  await student.getByText("Next", { exact: true }).click();
  assert.equal(
    await student.evaluate(() => document.activeElement.tagName),
    "LEGEND",
  );
  await student.locator(".answerModel svg").waitFor();
  await student.locator(".answerPhoto").evaluate((img) => img.decode());
  const initialModel = await student.locator(".answerModel svg").innerHTML();
  await student.locator(".option").first().hover();
  await student.waitForFunction(
    (before) => document.querySelector(".answerModel svg").innerHTML !== before,
    initialModel,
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
    await page.locator("article").getByText(name).waitFor();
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
  await click("Upload file");
  await page.setInputFiles("input[type=file]", testPhoto);
  await click("Upload");
  await page.locator("article").getByText("1.webp").waitFor();
  await click("List");
  await click("Preview private.txt");
  await page.getByRole("dialog").getByText("notes").waitFor();
  await page.keyboard.press("Escape");
  await click("Columns");
  await click("Preview 1.webp");
  await page.locator(".fileDetail img").waitFor();
  await click("Grid");
  await click("All site files");
  await page
    .locator(".fileRows small")
    .filter({ hasText: "Surveys /" })
    .first()
    .waitFor();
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
  await click("Projects");
  await click("Edit");
  await fill("title", "Classroom layout");
  await click("Add board");
  await page.getByLabel("Board name").fill("Furniture");
  await page.getByText("Add task").first().click();
  await page.getByLabel("Task title", { exact: true }).fill("Measure desks");
  await page.getByLabel("Private notes").fill("Confidential measurements");
  await page.getByLabel("Status of Measure desks").selectOption("1");
  await page.setInputFiles("input[type=file]", testPhoto);
  await page.getByLabel("Photo caption").fill("Project materials");
  await page.getByLabel("Publish task titles").check();
  await click("Add board");
  await page.getByLabel("Board name").fill("Private logistics");
  await click("Save");
  await page.getByText("Project saved").waitFor();
  const published = async () => (await fetch(base + "/api/public")).json();
  const project = (await published()).find((i) => i.kind === "project");
  assert.equal(project.boards.length, 1);
  assert.equal(project.boards[0].tasks[0].status, 1);
  assert.ok(!JSON.stringify(project).includes("Confidential"));
  const all = async () => (await page.request.get(base + "/api/admin")).json();
  const photo = (await all()).find((i) => i.kind === "project").boards[0]
    .photos[0].id;
  assert.equal((await fetch(base + "/api/photo/" + photo)).status, 404);
  await click("Edit");
  await page.getByLabel("Publish this gallery").check();
  await click("Save");
  await page.getByText("Project saved").waitFor();
  await page.getByText("Edit", { exact: true }).waitFor();
  assert.equal((await fetch(base + "/api/photo/" + photo)).status, 200);
  await student.goto(base + "/projects");
  await student.getByText("Measure desks").waitFor();
  assert.equal(await student.getByText("Private logistics").count(), 0);
  await click("Surveys");
  await click("New survey");
  await fill("title", "Classroom priorities");
  await fill("text", "Help plan the new space.");
  await page.locator("[name=protect]").check();
  await fill("pin", "0123");
  for (const [i, type] of ["scale", "multi", "rank", "grid"].entries()) {
    if (i) await click("Add question");
    const field = page.locator(".editForm.form > fieldset").last();
    await field
      .getByLabel("Question text")
      .fill(
        [
          "How important is quiet space?",
          "Choose up to two supplies",
          "Rank the spaces",
          "Rate each room",
        ][i],
      );
    await field.getByLabel("Answer format").selectOption(type);
    if (type === "multi") await field.getByText("Edit choices in bulk").click();
    if (!i) {
      await field.getByText(/Question icon/).click();
      await field.getByLabel("Search icons").fill("star");
      await field.getByRole("button", { name: "star", exact: true }).click();
    } else
      await field
        .locator("textarea")
        .last()
        .fill(
          [
            "",
            "Paper\nMarkers\nTape",
            "Studio\nLab\nLibrary",
            "Good\nFair\nPoor",
          ][i],
        );
    if (type === "grid") await field.getByLabel(/Topics/).fill("Lab\nStudio");
  }
  await page.locator("[name=published]").check();
  await click("Save");
  await page.getByText("Published", { exact: true }).waitFor();
  const form = (await published()).find(
    (i) => i.title === "Classroom priorities",
  );
  assert.equal(form.requiresCode, true);
  assert.ok(!JSON.stringify(form).includes("0123") && !form.pinHash);
  student.setDefaultTimeout(6000);
  await student.setViewportSize({ width: 390, height: 844 });
  await student.goto(base + "/survey/" + form.id);
  const press = (name) =>
    student.getByRole("button", { name, exact: true }).click();
  await student.locator(".fa-star").waitFor();
  await press("8");
  await press("Next");
  await student.getByLabel("Paper").check();
  await student.getByLabel("Tape").check();
  assert.ok(await student.getByLabel("Markers").isDisabled());
  await press("Next");
  await press("Move Lab up");
  await press("Next");
  await student.getByLabel("Lab / Good").check();
  await student.getByLabel("Studio / Fair").check();
  const code = student.getByLabel("Four-digit survey code");
  await code.fill("1111");
  await press("Submit response");
  await student.getByText(/Incorrect survey code/).waitFor();
  await code.fill("0123");
  await press("Submit response");
  await student.getByText("Thank you!").waitFor();
  const stored = (await all()).filter((i) => i.formId === form.id);
  assert.equal(stored.length, 1);
  assert.deepEqual(stored[0].answers, [
    "8",
    ["Paper", "Tape"],
    "Lab",
    "Studio",
    "Library",
    "Good",
    "Fair",
  ]);
  const charts = (
    await (await page.request.get(base + "/api/admin/live/" + form.id)).json()
  ).charts;
  assert.equal(charts.length, 7);
  assert.deepEqual(
    charts[1].bars.map((b) => b.count),
    [1, 0, 1],
  );
  await page
    .locator("article")
    .filter({ hasText: form.title })
    .getByText("Review data")
    .click();
  await page.locator("progress").first().waitFor();
  await click("Response table");
  await page.getByText("Paper; Tape").waitFor();
  page.once("dialog", (d) => d.accept());
  await click("Delete response");
  await page.getByText("Response deleted").waitFor();
  assert.ok(!(await all()).some((i) => i.formId === form.id));

  await click("Site settings");
  await click("Usage");
  await page.locator(".plot > div").first().waitFor();
  assert.equal(await page.locator(".plot > div").count(), 30);
  for (const [name, label] of [
    ["Website traffic", "Unique browsers"],
    ["User account analytics", "Failed logins"],
    ["Floorplan analytics", "Current proposals"],
    ["Automated insights", "Participation"],
  ]) {
    await click(name);
    await page
      .locator(".usageReport")
      .getByText(label, { exact: true })
      .waitFor();
  }
  await page.locator(".meters button").nth(1).click();
  await page
    .locator("figcaption")
    .getByText("Requests by day", { exact: false })
    .waitFor();
  await click("Version history");
  await page.getByText("Example deployment").waitFor();
  await click("Author profile");
  await fill("author", "Example author");
  await page.getByLabel("Value 1", { exact: true }).fill("North campus");
  await page.getByLabel("Profile picture").setInputFiles(testPhoto);
  await click("Use crop");
  await page.locator(".picture img").waitFor();
  for (const [i, title] of ["Homepage", "Homepage", "Sign in"].entries()) {
    await page.getByLabel(title + " photo").setInputFiles(testPhoto);
    await page.locator(".sliderEdit img").nth(i).waitFor();
  }
  await click("Save settings");
  await page.getByText("Settings saved").waitFor();
  await student.goto(base);
  await student.getByText("North campus").waitFor();
  await student.getByLabel("Play slideshow").waitFor();
  const show = await browser.newPage();
  await show.clock.install();
  await show.goto(base);
  await show.getByLabel("Pause slideshow").waitFor();
  const current = () => show.locator(".slide.current").getAttribute("src");
  const firstSlide = await current();
  await show.clock.fastForward(6100);
  assert.notEqual(await current(), firstSlide);
  await show.getByLabel("Pause slideshow").click();
  await show.clock.fastForward(6100);
  assert.notEqual(await current(), firstSlide);
  await show.getByLabel("Play slideshow").click();
  await show.clock.fastForward(6100);
  assert.equal(await current(), firstSlide);
  await show.close();
  assert.equal(await student.locator(".slide").count(), 2);
  const loginPreview = await browser.newPage();
  await loginPreview.goto(base + "/admin");
  await loginPreview.locator(".loginPhoto .slide.current").waitFor();
  await loginPreview.close();
  await student.locator(".publication").waitFor();
  assert.equal(await student.locator(".footerGrid > div").count(), 4);
  await student.getByText("Room plans").click();
  await student.getByText("Example author").waitFor();
  const pic = await student.locator(".author img").first().getAttribute("src");
  const profile = await fetch(base + pic);
  assert.equal(profile.headers.get("content-type"), "image/webp");
  const sharp = (await import("sharp")).default;
  const meta = await sharp(Buffer.from(await profile.arrayBuffer())).metadata();
  assert.equal(meta.width, meta.height);
  await click("Pages");
  await click("New page");
  await fill("title", "Our timeline");
  await click("+ Heading");
  await page.locator(".piece textarea").fill("Opening day");
  await click("+ Image");
  await page.getByLabel("Block image").setInputFiles(testPhoto);
  const draft = await page.locator(".piece img").getAttribute("src");
  const mediaUrl = base + draft.replace("/admin/", "/");
  assert.equal((await fetch(mediaUrl)).status, 404);
  await page.getByRole("button", { name: "Move earlier" }).last().click();
  await page.locator("[name=header]").check();
  await page.locator("[name=footer]").check();
  await page.locator("[name=published]").check();
  await click("Save");
  await page.getByText("View published page").waitFor();
  assert.equal((await fetch(mediaUrl)).status, 200);
  await student.reload();
  await student.getByRole("link", { name: "Our timeline" }).first().waitFor();
  assert.equal(
    await student.getByRole("link", { name: "Our timeline" }).count(),
    2,
  );
  await student.locator("header").getByText("Our timeline").click();
  await student.getByText("Opening day").waitFor();
  await click("Documents");
  await click("New document");
  await fill("title", "Advisor agenda");
  const body = page.getByRole("textbox", { name: "Document body" });
  // Exercise rich-text input through the editor's normal keyboard transactions.
  await body.click();
  await body.pressSequentially("Discuss room choices");
  const boldText = body
    .locator("strong")
    .filter({ hasText: "Discuss room choices" });
  await body.press("Control+a");
  await click("Bold");
  await boldText.waitFor();
  await page.getByLabel("Search Google Fonts").fill("Roboto");
  await page
    .locator('option[value="Roboto"],option:text-is("Roboto")')
    .first()
    .waitFor({ state: "attached" });
  await click("Save");
  await page.getByText("Saved privately").waitFor();
  await click("Edit");
  await boldText.waitFor();
  await click("Projects");
  await click("Edit");
  await page.locator(".pinPanel summary").click();
  await page.getByText("Document · Advisor agenda").click();
  await page.getByText("Survey · Classroom priorities").click();
  await page.getByLabel("Pin board to project").check();
  await click("Full screen");
  await click("Add column");
  await page.getByLabel("Column 4", { exact: true }).fill("Verified");
  await page.getByLabel("Status of Measure desks").selectOption("3");
  await click("Remove column 1");
  await click("Save project");
  await page.getByText("Project saved").waitFor();
  assert.equal(await page.locator(".pinBar button").count(), 3);
  const shared = (await published()).find((i) => i.kind === "project");
  assert.equal(shared.boards[0].columns[2], "Verified");
  assert.equal(shared.boards[0].tasks[0].status, 2);
  assert.ok(!JSON.stringify(await published()).includes("Advisor agenda"));
  await click("Toggle sidebar");
  await click("Toggle sidebar");
  // Synthetic rectangles exercise the API without including any school drawing.
  const { deflateSync } = await import("node:zlib");
  const rect = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ];
  const synthetic = {
    rooms: [..."ABCDE"].map((letter) => [letter, "test", [5, 5], rect, []]),
    hall: rect,
    hallLabel: "Test",
  };
  const post = async (path, data) =>
    page.request.post(base + "/api/admin/" + path, {
      headers: { "X-Move": "1" },
      data,
    });
  assert.ok(
    (
      await post("space", {
        code: deflateSync(JSON.stringify(synthetic)).toString("base64url"),
      })
    ).ok(),
  );
  const proposal = {
    name: "Sample",
    objects: [{ kind: "cube", color: "#123456", x: 4, z: 4, angle: 90 }],
    colors: { A: "#ff0044" },
  };
  const first = await (await post("designs", proposal)).json();
  const endpoint = base + "/api/designs/" + first.id;
  assert.equal((await fetch(endpoint)).status, 404);
  assert.ok((await post("designs/" + first.id, { published: true })).ok());
  assert.deepEqual(
    (await (await fetch(endpoint)).json()).objects,
    proposal.objects,
  );
  const second = await (
    await post("designs", { ...proposal, file: first.id, objects: [] })
  ).json();
  assert.equal((await fetch(base + "/api/designs/" + second.id)).status, 404);
  assert.equal((await (await fetch(base + "/api/designs")).json()).length, 1);
  // Software WebGL may still be initializing while the editor controls appear.
  page.setDefaultTimeout(15000);
  await page.goto(base + "/admin#new-space");
  await page.reload();
  await click("Open Sample");
  await page.getByText(/v2 · Saved/).waitFor();
  await click("2D");
  // These fixtures deliberately stack several large desks in a small room.
  await page.getByLabel("Prevent overlaps").uncheck();
  const maps = new Set();
  page.on("request", (r) => {
    if (r.url().includes("/finishes/")) maps.add(r.url().split("/").pop());
  });
  await click("Render");
  const render = page.getByRole("dialog", { name: "Render image" });
  await render.getByRole("combobox", { name: "Space" }).selectOption("A");
  await render.getByLabel("Camera angle").selectOption("Back left");
  await render.getByLabel("Background").selectOption({ label: "Transparent" });
  await render.getByLabel("Resolution").selectOption("1280");
  if (
    await page.evaluate(
      () => !!document.createElement("canvas").getContext("webgl2"),
    )
  ) {
    const wall = render.getByLabel("Wall finish"),
      floor = render.getByLabel("Floor finish");
    assert.equal(await wall.inputValue(), "block");
    assert.equal(await floor.inputValue(), "terrazzo");
    const download = render.getByRole("button", { name: "Download PNG" });
    await render.locator("button.primary:enabled").waitFor();
    assert.ok(maps.has("block512.webp") && maps.has("terrazzo512.webp"));
    assert.ok(![...maps].some((m) => m.endsWith("4096.webp")));
    await wall.selectOption("plaster");
    await floor.selectOption("planks");
    const [image] = await Promise.all([
      page.waitForEvent("download"),
      download.click(),
    ]);
    assert.ok(maps.has("plaster4096.webp") && maps.has("planks4096.webp"));
    const png = sharp(await image.path());
    const info = await png.metadata();
    assert.deepEqual(
      [info.format, info.width, info.height],
      ["png", 1280, 720],
    );
    const alpha = (await png.stats()).channels[3];
    assert.equal(alpha.min, 0);
    assert.equal(alpha.max, 255);
    page.once("dialog", (d) => d.accept());
    await click("Share image link");
    const link = render.getByRole("link", { name: "Open image" });
    await link.waitFor();
    const url = await link.getAttribute("href");
    assert.match(url, /\/renders\/[a-f0-9]{48}$/);
    const html = await (await fetch(url)).text();
    assert.match(html, /Exported by <strong>admin<\/strong>/);
    assert.match(html, /<time datetime=/);
    const shared = await fetch(url + "/image");
    assert.equal(shared.headers.get("content-type"), "image/png");
    assert.equal(
      (await sharp(Buffer.from(await shared.arrayBuffer())).metadata()).width,
      1280,
    );
    await click("Manage shared images");
    const gallery = page.getByRole("dialog", { name: "Shared images" });
    await gallery.getByRole("button", { name: "Copy link" }).waitFor();
    page.once("dialog", (d) => d.accept());
    await gallery.getByRole("button", { name: "Delete", exact: true }).click();
    await gallery.getByText(/haven’t shared/).waitFor();
    const deleted = await fetch(url);
    assert.equal(deleted.status, 410);
    assert.match(await deleted.text(), /This image has been deleted/);
    assert.equal((await fetch(url + "/image")).status, 410);
    await click("Back to render");
    assert.equal(await render.getByLabel("Resolution").inputValue(), "1280");
  } else await render.getByText(/WebGL 2 unavailable/).waitFor();
  await page.keyboard.press("Escape");
  await render.waitFor({ state: "hidden" });
  // A large desk is within snapping range of every wall in the 10 ft fixture.
  // Isolate keyboard rotation from automatic wall orientation.
  await page.getByRole("checkbox", { name: "Snap to walls" }).uncheck();
  await click("Owned");
  assert.equal(await page.locator(".assetTiles button").count(), 21);
  const rolling = page.getByRole("button", { name: "Add Grey rolling table" });
  await rolling.getByText("Qty 35 · 35 left").waitFor();
  await rolling.click();
  await rolling.getByText("Qty 35 · 34 left").waitFor();
  await click("Undo");
  await rolling.getByText("Qty 35 · 35 left").waitFor();
  await click("Purchased");
  assert.equal(
    await page.getByRole("button", { name: "Add 3D printer station" }).count(),
    0,
  );
  await click("Add Yamaha Arius 88-key digital piano");
  await page
    .locator(".planCosts")
    .getByText("1 × $1,100", { exact: false })
    .waitFor();
  await click("Undo");
  const category = page.getByLabel("Asset category");
  await category.selectOption({ label: "Desks & cubicles" });
  assert.equal(await page.locator(".assetTiles button").count(), 6);
  await click("Add Advisor U-shaped desk cubicle");
  const angle = page.locator(".coords input").last();
  await angle.waitFor();
  await page.keyboard.press("r");
  await page.waitForFunction(
    (el) => el.value === "90",
    await angle.elementHandle(),
  );
  await page.keyboard.press("Control+d");
  await page.locator(".movable").nth(1).waitFor({ state: "attached" });
  await page.keyboard.press("Delete");
  await page.locator(".movable").nth(1).waitFor({ state: "detached" });
  await page.keyboard.press("Control+z");
  await page.getByText(/v3 · Saved/).waitFor({ timeout: 8000 });
  const [latest] = await (
    await page.request.get(base + "/api/admin/designs")
  ).json();
  assert.equal(latest.file, first.id);
  const saved = await (
    await page.request.get(base + "/api/admin/designs/" + latest.id)
  ).json();
  assert.deepEqual(
    saved.objects.map((o) => [o.kind, o.angle]),
    [
      ["advisor", 90],
      ["advisor", 90],
    ],
  );
  assert.equal((await fetch(base + "/api/designs/" + latest.id)).status, 404);
  await page.reload();
  await click("Open Sample");
  await page.getByText(/v3 · Saved/).waitFor();
  await click("2D");
  // These fixtures deliberately stack several large desks in a small room.
  await page.getByLabel("Prevent overlaps").uncheck();
  assert.equal(await page.locator(".movable").count(), 2);
  await click("Versions");
  await page
    .locator(".saves button")
    .filter({ hasText: "Sample · v1" })
    .click();
  await page.getByText(/v1 · Saved/).waitFor();
  assert.equal(await page.locator(".movable").count(), 1);
  await click("Multi-select");
  await click("Select all assets");
  await click("Duplicate selection");
  await page.locator(".movable").nth(1).waitFor({ state: "attached" });
  await page.keyboard.press("Control+a");
  await page.getByText("2 assets selected").waitFor();
  await page.keyboard.press("Control+c");
  await page.keyboard.press("Control+v");
  await page.locator(".movable").nth(3).waitFor({ state: "attached" });
  await click("Undo");
  assert.equal(await page.locator(".movable").count(), 2);
  await click("Asset tracker");
  await page
    .locator(".seatSummary tfoot td:first-of-type")
    .filter({ hasText: /^8$/ })
    .waitFor();
  const projectSelect = page.getByLabel("Space project", { exact: true });
  const projectDialog = page.getByRole("dialog");
  async function projectAction(label, title) {
    await click(label);
    if (title) await projectDialog.getByLabel("Project name").fill(title);
    await projectDialog
      .getByRole("button", {
        name: label === "New project" ? "Create project" : label,
        exact: true,
      })
      .click();
    await projectDialog.waitFor({ state: "hidden" });
  }
  await projectAction("Duplicate project", "Alternate");
  assert.equal(await page.locator(".saves strong").count(), 1);
  assert.equal(await page.locator(".movable").count(), 2);
  const copyId = await projectSelect.inputValue();
  assert.equal((await fetch(base + "/api/designs/" + copyId)).status, 404);
  await projectAction("Rename project", "Renamed");
  await projectAction("New project", "Blank");
  await page.getByText("0 assets", { exact: true }).waitFor();
  await projectSelect.selectOption({ label: "Renamed" });
  await page
    .locator(".seatSummary tfoot td:first-of-type")
    .filter({ hasText: /^8$/ })
    .waitFor();
  await projectAction("Delete project");
  assert.equal(
    (await page.request.get(base + "/api/admin/designs/" + copyId)).status(),
    404,
  );
  await projectSelect.selectOption({ value: first.id });
  await page.locator(".saves strong").nth(3).waitFor();
  assert.equal(await page.locator(".movable").count(), 2);
  await click("Back to projects");
  const tvUpload = await (
    await page.request.post(base + "/api/admin/media", {
      headers: { "X-Move": "1" },
      multipart: {
        display: "1",
        file: {
          name: "screen.jpg",
          mimeType: "image/jpeg",
          buffer: readFileSync(testPhoto),
        },
      },
    })
  ).json();
  assert.ok(tvUpload.id);
  const gallery = async () =>
    (await page.request.get(base + "/api/admin/screens")).json();
  assert.ok((await gallery()).some((m) => m.id === tvUpload.id));
  const screenUrl = base + "/api/media/" + tvUpload.id;
  const workshop = [
    { kind: "bench", width: 9, gear: ["x1c", "laser"], offset: 1 },
    { kind: "peg", width: 6, color: "#ffffff" },
    { kind: "counter", width: 8 },
    { kind: "wall", screen: tvUpload.id, diagonal: 80 },
    {
      kind: "computer",
      role: "advisor",
      seatGroup: randomUUID(),
      seats: ["mesh", "seat"],
      desks: [["mini", "mini"]],
      displays: { "0-mini-1": { image: tvUpload.id, mode: "fill" } },
    },
    {
      kind: "blueRound",
      partitions: true,
      desks: [[], ["macbook", "book"]],
      displays: { "1-macbook": { image: tvUpload.id, mode: "fit" } },
    },
    { kind: "adjustable", height: 28 },
    { kind: "library", shelfShift: -2 },
    { kind: "warehousePeg", gear: ["toolTop"] },
    {
      kind: "island",
      count: 4,
      desks: [
        ["macbook", "divider"],
        ["mini", "book"],
      ],
    },
  ].map((o) => ({ ...proposal.objects[0], ...o }));
  const workshopSave = await (
    await post("designs", { ...proposal, objects: workshop })
  ).json();
  const restored = await (
    await page.request.get(base + "/api/admin/designs/" + workshopSave.id)
  ).json();
  assert.deepEqual(restored.objects, workshop);
  assert.ok((await gallery()).some((m) => m.id === tvUpload.id));
  const assets = await (
    await page.request.get(base + "/api/admin/site-files")
  ).json();
  assert.ok(
    assets
      .find((f) => f.id === tvUpload.id)
      .locations.some((x) => x.includes("TV (item 4)")),
  );
  for (const section of [
    "Surveys",
    "Floorplans",
    "Projects",
    "Site settings",
    "Pages",
  ])
    assert.ok(
      assets.some((f) => f.locations.some((x) => x.startsWith(section + " /"))),
      section,
    );
  assert.equal(
    (await fetch(base + "/api/admin/site-image/" + tvUpload.id)).status,
    401,
  );
  assert.equal((await fetch(base + "/api/admin/site-files")).status, 401);
  assert.equal((await fetch(screenUrl)).status, 404);
  await post("designs/" + workshopSave.id, { published: true });
  assert.equal((await fetch(screenUrl)).status, 200);
  const removeProject = (published) =>
    post("space-projects/" + workshopSave.file, {
      action: "delete",
      latest: workshopSave.id,
      published,
    });
  assert.equal((await removeProject([])).status(), 409);
  assert.equal((await removeProject([workshopSave.id])).status(), 200);
  assert.equal((await fetch(endpoint)).status, 200);
  assert.equal(
    (await fetch(base + "/api/designs/" + workshopSave.id)).status,
    404,
  );
  assert.equal((await fetch(screenUrl)).status, 404);
  assert.equal(
    (
      await post("designs", {
        ...proposal,
        objects: [{ ...workshop[0], width: 3 }],
      })
    ).status(),
    400,
  );
  await post("designs/" + first.id, { published: false });
  assert.equal((await fetch(endpoint)).status, 404);
  assert.equal((await fetch(base + "/api/admin/usage")).status, 401);
  await student.goto(base + "/privacy");
  await student.getByRole("heading", { name: "Privacy policy" }).waitFor();
  await student.goto(base + "/terms");
  await student.getByRole("heading", { name: "Terms of use" }).waitFor();
  const stats = await (
    await page.request.get(base + "/api/admin/usage")
  ).json();
  assert.ok(stats.days.at(-1).storage > 0 && stats.days.at(-1).requests > 0);
  assert.ok(stats.pages.some((p) => p.page === "/privacy" && p.views > 0));
  const documentItem = (await all()).find((i) => i.kind === "document");
  await post("save", { ...documentItem, published: true });
  await student.goto(base + "/document/" + documentItem.id);
  await student
    .locator(".tiptap strong")
    .filter({ hasText: "Discuss room choices" })
    .waitFor();
  assert.equal(await student.locator("[contenteditable=true]").count(), 0);
  await post("save", { ...documentItem, published: false });
  assert.ok(!(await published()).some((i) => i.id === documentItem.id));
  await click("Sign out");
  await page.getByText("Workspace sign in").waitFor();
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
