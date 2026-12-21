import sharp from "sharp";
import test from "node:test";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
test("Planner invitations, isolation, sharing and review", async (t) => {
  const dir = mkdtempSync(tmpdir() + "/portal-"),
    password = randomUUID();
  const child = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: "31548",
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
  function client() {
    let cookie = "";
    return async (path, body, status = 200, method = body ? "POST" : "GET") => {
      const png = Buffer.isBuffer(body),
        form = body instanceof FormData;
      const r = await fetch("http://127.0.0.1:31548/api/" + path, {
        method,
        headers: {
          cookie,
          "X-Move": "1",
          ...(!form && {
            "Content-Type": png ? "image/png" : "application/json",
          }),
        },
        body: png || form ? body : JSON.stringify(body),
      });
      assert.equal(r.status, status, path);
      if (r.headers.has("set-cookie"))
        cookie = r.headers.get("set-cookie").split(";")[0];
      if (status === 200) return r.json();
    };
  }
  const admin = client(),
    alice = client(),
    bob = client(),
    guest = client();
  await admin("login", { password });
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
  await admin("admin/space", {
    code: deflateSync(JSON.stringify(synthetic)).toString("base64url"),
  });
  const accounts = "admin/accounts",
    designs = "admin/designs";
  for (const [username, who] of [
    ["alice", alice],
    ["bob", bob],
  ]) {
    const invitation = await admin(accounts, { action: "create", username });
    const setup = { ...invitation, password: randomUUID() };
    await guest("activate", { ...setup, invite: "wrong" }, 400);
    await who("activate", setup);
    await guest("activate", setup, 400);
    await who("admin/logout", {});
    await who("login", { username, password: setup.password });
  }
  await guest("requests", undefined, 401);
  const request = {
    title: "Larger labels",
    feature: "Surveys",
    description: "Increase font size",
    urgency: "Normal",
  };
  const ticket = await alice("requests", request);
  await bob("requests", { ...request, urgency: "invalid" }, 400);
  assert.equal((await bob("requests")).length, 0);
  assert.equal((await admin("requests"))[0].author, "alice");
  const archive = "admin/requests/" + ticket.id;
  await alice(archive, { archived: true }, 403);
  await admin(archive, { archived: true });
  assert.ok((await alice("requests"))[0].archived);
  await admin(archive, { archived: false });
  assert.equal((await alice("requests"))[0].archived, null);
  await guest("incidents", {
    category: "TypeError",
    page: "survey",
    message: "private contents",
  });
  await alice("admin/incidents", undefined, 403);
  const incidents = await admin("admin/incidents");
  assert.ok(incidents.some((r) => r.category === "TypeError"));
  assert.ok(!JSON.stringify(incidents).includes("private contents"));
  await guest("admin/renders", undefined, 401);
  await alice("admin/renders", {}, 403);
  assert.deepEqual(await alice("admin/renders"), []);
  await alice(accounts, undefined, 403);
  await alice("admin", undefined, 403);
  await alice("admin/space", {}, 403);
  for (const path of ["site-files", "site-layout", "site-image/test"])
    await alice("admin/" + path, undefined, 403);
  await guest("community", undefined, 401);
  const draft = { name: "Studio", objects: [], colors: {} };
  const root = "admin/lab";
  await guest(root, undefined, 401);
  await alice(root, undefined, 403);
  const level = {
    site: "Lawn",
    rooms: [
      {
        name: "Office",
        x: 0,
        y: 0,
        w: 20,
        h: 12,
        wall: "block",
        floor: "carpet",
        openings: [],
      },
    ],
  };
  const building = { name: "Test building", levels: [level, level] };
  await alice(root, building, 403);
  await admin(root, { ...building, levels: [] }, 400);
  const library = root + "/" + (await admin(root, building)).id;
  const lab = library + "/designs";
  const wc = { kind: "wc", x: 4, z: 3, color: "#ffffff", angle: 0 };
  const furnished = { ...draft, objects: [wc] };
  await admin(designs, furnished, 400);
  const design = { name: "Lab only", levels: [draft, furnished] };
  await admin(lab, { ...design, levels: [draft] }, 400);
  const v1 = await admin(lab, design);
  const v2 = await admin(lab, { ...design, file: v1.file });
  assert.equal(v2.version, 2);
  assert.deepEqual((await admin(lab + "/" + v2.id)).levels, design.levels);
  await alice(lab + "/" + v2.id, undefined, 403);
  await admin("community/" + v2.id, undefined, 404);
  await guest("designs/" + v2.id, undefined, 404);
  assert.deepEqual(await admin(designs), []);
  await admin(library, undefined, 409, "DELETE");
  await admin(
    library + "/projects/" + v1.file,
    { latest: v1.id, action: "delete" },
    409,
  );
  await admin(library + "/projects/" + v1.file, {
    latest: v2.id,
    action: "delete",
  });
  await admin(library, undefined, 200, "DELETE");
  assert.deepEqual(await admin(root), []);
  const first = await alice(designs, draft);
  const own = designs + "/" + first.id,
    view = "community/" + first.id,
    review = "admin/review/" + first.id,
    publicURL = "designs/" + first.id;
  await bob(own, undefined, 404);
  await bob(own, { shared: true }, 404);
  await bob(designs, { ...draft, file: first.id }, 400);
  await bob("admin/space-projects/" + first.id, { title: "Changed" }, 404);
  await admin(view, undefined, 404);
  await alice(own, { published: true }, 403);
  await alice(own, { shared: true });
  assert.equal((await bob("community"))[0].author, "alice");
  await bob(view);
  await alice("profile", { displayName: "A. Planner", avatar: null });
  assert.equal((await bob("community"))[0].author, "A. Planner");
  assert.equal((await alice("session")).username, "alice");
  const upload = new FormData();
  const picture = await sharp({
    create: { width: 64, height: 64, channels: 3, background: "#008965" },
  })
    .png()
    .toBuffer();
  upload.append("file", new Blob([picture], { type: "image/png" }), "demo.png");
  const imageId = (await alice("admin/media", upload)).id;
  await bob("profile", { displayName: "B", avatar: imageId }, 400);
  const screen = {
    kind: "wall",
    x: 3,
    z: 1,
    angle: 0,
    color: "#112233",
    screen: imageId,
  };
  const monitor = {
    ...screen,
    kind: "computer",
    screen: undefined,
    desks: [["mini"]],
    displays: { "0-mini-0": { image: imageId, mode: "fill" } },
  };
  const source = await alice(designs, { ...draft, objects: [screen, monitor] });
  const copyPath = "community/" + source.id + "/copy";
  await bob(copyPath, {}, 404);
  await alice(designs + "/" + source.id, { shared: true });
  const copy = await bob(copyPath, {});
  await alice(designs + "/" + source.id, { shared: false });
  await bob(copyPath, {}, 404);
  const privateCopy = await bob(designs + "/" + copy.file);
  assert.equal(privateCopy.version, 1);
  assert.equal(
    privateCopy.published + privateCopy.pending + privateCopy.shared,
    0,
  );
  assert.notEqual(privateCopy.objects[0].screen, imageId);
  assert.equal(
    privateCopy.objects[1].displays["0-mini-0"].image,
    privateCopy.objects[0].screen,
  );
  assert.equal((await bob(designs, privateCopy)).version, 2);
  await alice(designs + "/" + copy.file, undefined, 404);
  await guest("designs/" + copy.file, undefined, 404);

  await alice(own, { shared: false });
  await alice(own, { pending: true });
  await bob(view, undefined, 404);
  await admin(view);
  await alice(review, { action: "approve" }, 403);
  await guest(publicURL, undefined, 404);
  await admin(review, { action: "approve" });
  await guest(publicURL);
  const second = await alice(designs, { ...draft, file: first.id });
  await guest("designs/" + second.id, undefined, 404);
  await bob("community/" + second.id, undefined, 404);
  await admin(review, { action: "withdraw" });
  await guest(publicURL, undefined, 404);
  const { id } = await alice("session");
  await admin(accounts, { id, action: "publisher", enabled: true });
  await alice(own, { published: true });
  const renders = "admin/renders";
  const image = await sharp({
    create: { width: 1280, height: 720, channels: 3, background: "#006344" },
  })
    .png()
    .toBuffer();
  const links = await Promise.all([
    alice(renders, image),
    alice(renders, image),
  ]);
  assert.notEqual(links[0].id, links[1].id);
  assert.equal((await alice(renders)).length, 2);
  assert.deepEqual(await bob(renders), []);
  const link = renders + "/" + links[0].id;
  await bob(link, undefined, 404, "DELETE");
  assert.equal((await alice(renders)).length, 2);
  await bob("admin/usage", undefined, 403);
  await guest("planner-activity", { event: "editing", seconds: 20 }, 401);
  await alice("planner-activity", { event: "editing", seconds: 20 }, 204);
  await alice("planner-activity", { event: "editing", seconds: 100 }, 400);
  for (const session of ["b", "c"])
    await guest(
      "visit",
      {
        page: "/",
        seconds: 0,
        view: true,
        device: "Phone",
        visitor: "a".repeat(32),
        session: session.repeat(32),
      },
      204,
    );
  const { analytics } = await admin("admin/usage");
  assert.equal(analytics.events.share[0][1], 2);
  assert.equal(analytics.editor.seconds, 20);
  assert.equal(analytics.audience.visitors, 1);
  assert.equal(analytics.audience.sessions, 2);
  assert.equal(analytics.audience.returning, 1);
  assert.equal(analytics.events.device[0][1], 2);
  assert.equal(analytics.events.copy[0][1], 1);
  assert.ok(analytics.accounts.find((a) => a.username === "alice").lastLogin);
  assert.ok(analytics.proposals.plans);
  assert.ok(!JSON.stringify(analytics).includes("a".repeat(32)));
  await admin(accounts, { id, action: "publisher", enabled: false });
  await alice(link, undefined, 204, "DELETE");
  assert.equal((await alice(renders)).length, 1);
  await alice(own, { published: false });
  await alice(own, { published: true }, 403);
  await admin(accounts, { id, action: "archive" });
  await alice("session", undefined, 401);
  assert.equal((await admin(accounts)).find((u) => u.id === id).archived, 1);
  await admin(accounts, { id, action: "reset" }, 409);
  await admin(accounts, { id, action: "restore" });
  assert.equal((await admin(accounts)).find((u) => u.id === id).archived, 0);
  await admin(accounts, { id, action: "disabled", enabled: true });
  await alice("session", undefined, 401);
});

test("Error retention removes expired records and keeps recent incidents", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { installSupport } = await import("./support.js");
  const { default: express } = await import("express");
  const db = new DatabaseSync(":memory:");
  const app = express();
  const pass = (req, res, next) => next();
  db.exec(
    "CREATE TABLE incidents(id INTEGER PRIMARY KEY,created INTEGER,source TEXT,category TEXT,location TEXT,revision TEXT)",
  );
  const insert = db.prepare("INSERT INTO incidents(created) VALUES(?)");
  insert.run(Date.now() - 31 * 86400000);
  insert.run(Date.now() - 29 * 86400000);
  installSupport(app, db, pass, pass, () => pass);
  assert.deepEqual(
    db
      .prepare("SELECT id FROM incidents")
      .all()
      .map((r) => r.id),
    [2],
  );
  app.emit("close");
  db.close();
});
