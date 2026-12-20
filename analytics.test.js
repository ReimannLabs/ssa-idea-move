import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  setupAnalytics,
  analytics,
  pruneAnalytics,
  memberDay,
  count,
  traffic,
} from "./analytics.js";

test("Usage retains 30 UTC days and compares only the latest submitted alternative per file", () => {
  const db = new DatabaseSync(":memory:");
  setupAnalytics(db);
  db.exec(`CREATE TABLE planners(id,username,displayName,disabled,password,publisher);
 CREATE TABLE designs(id,file,version,created,owner,name,shared,pending,published,body);`);
  memberDay(db, "admin", true, 30);
  count(db, "review");
  traffic(db, {
    visitor: "a".repeat(32),
    session: "b".repeat(32),
    seconds: 10,
    view: true,
    page: "/",
  });
  for (const t of ["activity", "member_days", "audiences"])
    db.exec("UPDATE " + t + " SET day=date('now','-30 days')");
  pruneAnalytics(db);
  const insert = db.prepare(
    "INSERT INTO designs VALUES(?,?,?,?,'admin','Idea',0,?,?,?)",
  );
  const add = (file, v, pending, published, objects) =>
    insert.run(
      file + v,
      file,
      v,
      Date.now(),
      pending,
      published,
      JSON.stringify({ objects }),
    );
  const piano = { kind: "arius" };
  add("A", 1, 0, 1, [piano, piano]);
  add("A", 2, 1, 0, [piano, ...Array(56).fill({ kind: "computer" })]);
  add("A", 3, 0, 0, [piano, piano]);
  add("B", 1, 0, 1, []);
  const { proposals: p, events, editor, audience, summary } = analytics(db);
  assert.equal(editor.seconds, 0);
  assert.equal(audience.visitors, 0);
  assert.equal(events.review, undefined);
  assert.equal(summary.versions, 4);
  assert.equal(p.plans, 2);
  assert.equal(p.adequate, 1);
  assert.equal(p.over, 1);
  assert.equal(p.totals.student, 56);
  assert.equal(p.cost, 110000);
  db.close();
});
