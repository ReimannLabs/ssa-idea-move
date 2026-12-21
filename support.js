import { randomUUID } from "node:crypto";
const retention = 30 * 86400000;
export function installSupport(app, db, signed, authenticated, limit) {
  db.exec(`
CREATE TABLE IF NOT EXISTS incidents(id INTEGER PRIMARY KEY, created INTEGER, source TEXT, category TEXT, location TEXT, revision TEXT);
CREATE INDEX IF NOT EXISTS incident_time ON incidents(created);
CREATE TABLE IF NOT EXISTS suggestions(id TEXT PRIMARY KEY, owner TEXT, title TEXT, feature TEXT, description TEXT, urgency TEXT, created INTEGER, archived INTEGER);
`);
  const purge = () =>
    db
      .prepare("DELETE FROM incidents WHERE created<=?")
      .run(Date.now() - retention);
  purge();
  const timer = setInterval(purge, 3600000).unref();
  app.once("close", () => clearInterval(timer));
  const insert = db.prepare(
    "INSERT INTO incidents(created,source,category,location,revision) VALUES(?,?,?,?,?)",
  );
  function report(source, category, location) {
    try {
      insert.run(
        Date.now(),
        source,
        category,
        location,
        process.env.APP_REVISION || "local",
      );
    } catch {
      console.error("Error log unavailable");
    }
  }
  app.post("/api/incidents", limit(30), (req, res) => {
    const { category, page, line, column, bundle } = req.body || {};
    if (
      ![
        "TypeError",
        "ReferenceError",
        "RangeError",
        "SyntaxError",
        "Error",
        "Unhandled rejection",
        "Resource failure",
      ].includes(category) ||
      ![
        "home",
        "admin",
        "survey",
        "updates",
        "projects",
        "space",
        "surveys",
        "page",
        "other",
      ].includes(page)
    )
      return res.sendStatus(400);
    const point =
      Number.isSafeInteger(line) &&
      Number.isSafeInteger(column) &&
      line > 0 &&
      column >= 0 &&
      typeof bundle === "string" &&
      /^[\w-]{1,80}\.js$/.test(bundle)
        ? ` · ${bundle}:${line}:${column}`
        : "";
    report("Browser", category, page + point);
    res.json({ ok: true });
  });
  app.get("/api/admin/incidents", authenticated, (req, res) => {
    purge();
    res.json(db.prepare("SELECT * FROM incidents ORDER BY id DESC").all());
  });
  app.get("/api/requests", signed, (req, res) => {
    const where = req.user.admin ? "" : "WHERE s.owner=?";
    res.json(
      db
        .prepare(
          `SELECT s.*, coalesce(p.username,'admin') AS author FROM suggestions s LEFT JOIN planners p ON p.id=s.owner ${where} ORDER BY s.created DESC`,
        )
        .all(...(req.user.admin ? [] : [req.user.id])),
    );
  });
  app.post("/api/requests", signed, limit(20), (req, res) => {
    const { title, feature, description, urgency } = req.body || {};
    const valid = (x, n) => typeof x === "string" && x.trim() && x.length <= n;
    if (
      !valid(title, 160) ||
      !valid(feature, 80) ||
      !valid(description, 5000) ||
      !["Low", "Normal", "High", "Urgent"].includes(urgency)
    )
      return res.status(400).json({ error: "Complete all request fields." });
    const id = randomUUID();
    db.prepare("INSERT INTO suggestions VALUES(?,?,?,?,?,?,?,NULL)").run(
      id,
      req.user.id,
      title.trim(),
      feature.trim(),
      description.trim(),
      urgency,
      Date.now(),
    );
    res.json({ id });
  });
  app.post("/api/admin/requests/:id", authenticated, (req, res) => {
    const archived = req.body?.archived;
    if (typeof archived !== "boolean") return res.sendStatus(400);
    if (
      !db
        .prepare("UPDATE suggestions SET archived=? WHERE id=?")
        .run(archived ? Date.now() : null, req.params.id).changes
    )
      return res.sendStatus(404);
    res.json({ ok: true });
  });
  return report;
}
