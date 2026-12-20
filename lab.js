import { randomUUID } from "node:crypto";
import { validateBuilding } from "./campus.js";
import { catalog, validOptions, screenIds } from "./furniture.js";
export function installLab(app, db) {
  // Mounted after the coordinator guard. Never join the publishing or community tables.
  db.exec(`CREATE TABLE IF NOT EXISTS lab_buildings(id TEXT PRIMARY KEY,name TEXT,levels TEXT,created INTEGER);
 CREATE TABLE IF NOT EXISTS lab_versions(id TEXT PRIMARY KEY,building TEXT,file TEXT,name TEXT,version INTEGER,created INTEGER,body TEXT,projectTitle TEXT, UNIQUE(building,file,version));`);
  const root = "/api/admin/lab",
    base = root + "/:building/designs";
  const title = (s) => typeof s === "string" && s.trim() && s.length <= 100;
  const color = (s) => typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s);
  const bad = (res, error = "Check the design and try again.") =>
    res.status(400).json({ error });
  app.get(root, (_, res) =>
    res.json(
      db
        .prepare(
          "SELECT b.*, (SELECT count(DISTINCT file) FROM lab_versions WHERE building=b.id) projects FROM lab_buildings b ORDER BY created DESC",
        )
        .all()
        .map((b) => ({ ...b, levels: JSON.parse(b.levels) })),
    ),
  );
  app.post(root, (req, res) => {
    const { name, levels } = req.body || {};
    if (
      !title(name) ||
      !Array.isArray(levels) ||
      !levels.length ||
      levels.length > 10
    )
      return bad(res, "Name the building and add 1–10 floors.");
    try {
      validateBuilding(levels);
    } catch {
      return bad(res, "Check floor dimensions and openings.");
    }
    const id = randomUUID();
    db.prepare("INSERT INTO lab_buildings VALUES(?,?,?,?)").run(
      id,
      name.trim(),
      JSON.stringify(levels),
      Date.now(),
    );
    res.json({ id });
  });
  app.delete(root + "/:building", (req, res) => {
    const id = req.params.building;
    if (db.prepare("SELECT 1 FROM lab_versions WHERE building=?").get(id))
      return res
        .status(409)
        .json({ error: "Delete the building’s design projects first." });
    db.prepare("DELETE FROM lab_buildings WHERE id=?").run(id);
    res.json({ ok: true });
  });
  app.get(base, (req, res) =>
    res.json(
      db
        .prepare(
          "SELECT id,file,name,version,created,projectTitle FROM lab_versions WHERE building=? ORDER BY created DESC,rowid DESC",
        )
        .all(req.params.building),
    ),
  );
  app.get(base + "/:id", (req, res) => {
    const row = db
      .prepare("SELECT * FROM lab_versions WHERE building=? AND id=?")
      .get(req.params.building, req.params.id);
    if (!row) return res.sendStatus(404);
    const { body, ...meta } = row;
    res.json({ ...meta, levels: JSON.parse(body) });
  });
  app.post(base, (req, res) => {
    const { building } = req.params,
      { name, file, levels } = req.body || {};
    const row = db
      .prepare("SELECT levels FROM lab_buildings WHERE id=?")
      .get(building);
    if (
      !row ||
      !title(name) ||
      !Array.isArray(levels) ||
      (file !== undefined && typeof file !== "string")
    )
      return bad(res);
    const layout = JSON.parse(row.levels);
    const owns = db.prepare("SELECT 1 FROM media WHERE id=? AND owner='admin'");
    if (
      levels.length !== layout.length ||
      !levels.every(
        (l, i) =>
          l &&
          Array.isArray(l.objects) &&
          l.objects.length <= 300 &&
          l.colors &&
          typeof l.colors === "object" &&
          !Array.isArray(l.colors) &&
          Object.entries(l.colors).every(
            ([k, c]) =>
              /^[A-Z](-\d+)?$/.test(k) &&
              k.charCodeAt(0) - 65 < layout[i].rooms.length &&
              color(c),
          ) &&
          l.objects.every(
            (o) =>
              o &&
              typeof o.kind === "string" &&
              Object.hasOwn(catalog, o.kind) &&
              [o.x, o.z, o.angle].every(
                (n) => Number.isFinite(n) && Math.abs(n) <= 360,
              ) &&
              color(o.color) &&
              validOptions(o) &&
              screenIds(o).every((id) => owns.get(id)),
          ),
      )
    )
      return bad(res);
    const last =
      file !== undefined &&
      db
        .prepare(
          "SELECT version,projectTitle FROM lab_versions WHERE building=? AND file=? ORDER BY version DESC LIMIT 1",
        )
        .get(building, file);
    if (file !== undefined && !last) return bad(res);
    const id = randomUUID(),
      version = (last?.version || 0) + 1,
      created = Date.now();
    db.prepare("INSERT INTO lab_versions VALUES(?,?,?,?,?,?,?,?)").run(
      id,
      building,
      file || id,
      name.trim(),
      version,
      created,
      JSON.stringify(levels),
      last?.projectTitle || null,
    );
    res.json({ id, file: file || id, name: name.trim(), version, created });
  });
  app.post(root + "/:building/projects/:file", (req, res) => {
    const { building, file } = req.params,
      { action, title: name, latest } = req.body || {};
    const row = db
      .prepare(
        "SELECT id FROM lab_versions WHERE building=? AND file=? ORDER BY version DESC LIMIT 1",
      )
      .get(building, file);
    if (!row || row.id !== latest) return res.sendStatus(409);
    if (action === "delete")
      db.prepare("DELETE FROM lab_versions WHERE building=? AND file=?").run(
        building,
        file,
      );
    else if (action === "rename" && title(name))
      db.prepare(
        "UPDATE lab_versions SET projectTitle=? WHERE building=? AND file=?",
      ).run(name.trim(), building, file);
    else return bad(res);
    res.json({ title: name?.trim() });
  });
}
