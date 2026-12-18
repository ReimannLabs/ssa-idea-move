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
      const png = Buffer.isBuffer(body);
      const r = await fetch("http://127.0.0.1:31548/api/" + path, {
        method,
        headers: {
          cookie,
          "X-Move": "1",
          "Content-Type": png ? "image/png" : "application/json",
        },
        body: png ? body : JSON.stringify(body),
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
  await admin(accounts, { id, action: "publisher", enabled: false });
  await alice(link, undefined, 204, "DELETE");
  assert.equal((await alice(renders)).length, 1);
  await alice(own, { published: false });
  await alice(own, { published: true }, 403);
  await admin(accounts, { id, action: "disabled", enabled: true });
  await alice("session", undefined, 401);
});
