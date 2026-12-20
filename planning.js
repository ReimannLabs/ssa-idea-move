import { equipment } from "./equipment.js";
import {
  setupAnalytics,
  pruneAnalytics,
  count,
  edits,
  analytics,
  traffic,
} from "./analytics.js";
import { randomUUID } from "node:crypto";
import { readdirSync, statSync } from "node:fs";
import { catalog, screenIds, validOptions } from "./furniture.js";

const day = () => new Date().toISOString().slice(0, 10);
export function recordDeployment(db) {
  const revision = process.env.APP_REVISION;
  if (revision && revision !== "local") {
    db.prepare(
      "INSERT INTO deployments SELECT ?,?,? WHERE NOT EXISTS (SELECT 1 FROM (SELECT revision FROM deployments ORDER BY rowid DESC LIMIT 1) WHERE revision=?)",
    ).run(revision, Date.now(), process.env.RELEASE_NOTE || "", revision);
  }
}
export function usage(app, db, dir) {
  setupAnalytics(db);
  db.exec(`CREATE TABLE IF NOT EXISTS daily(day TEXT PRIMARY KEY, requests INTEGER DEFAULT 0, errors INTEGER DEFAULT 0, bytes INTEGER DEFAULT 0, storage INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS visits(day TEXT,page TEXT,views INTEGER DEFAULT 0,seconds REAL DEFAULT 0,PRIMARY KEY(day,page))`);
  db.exec(
    "CREATE TABLE IF NOT EXISTS deployments(revision TEXT, started INTEGER, note TEXT)",
  );
  function sample() {
    pruneAnalytics(db);
    const date = day();
    const bytes = [dir, dir + "/files"].reduce(
      (sum, d) =>
        sum +
        readdirSync(d, { withFileTypes: true })
          .filter((f) => f.isFile())
          .reduce(
            (s, f) =>
              s + statSync(d + "/" + f.name, { throwIfNoEntry: false })?.size ||
              s,
            0,
          ),
      0,
    );
    db.prepare(
      "INSERT INTO daily(day,storage) VALUES(?,?) ON CONFLICT(day) DO UPDATE SET storage=excluded.storage",
    ).run(date, bytes);
    db.exec(
      "DELETE FROM visits WHERE day<date('now','-29 days');DELETE FROM daily WHERE day<date('now','-29 days')",
    );
  }
  sample();
  setInterval(sample, 3600000).unref();
  let date = day();
  const inc = db.prepare(
    "UPDATE daily SET requests=requests+1,errors=errors+?,bytes=bytes+? WHERE day=?",
  );
  app.use((req, res, next) => {
    res.once("finish", () => {
      if (date !== day()) {
        sample();
        date = day();
      }
      inc.run(
        Number(res.statusCode >= 400),
        Number(res.getHeader("Content-Length")) || 0,
        date,
      );
    });
    next();
  });
  return (authenticated, limit) => {
    app.post("/api/visit", limit(6000), (req, res) => {
      const { page, seconds, view } = req.body;
      if (
        typeof page !== "string" ||
        !/^\/(?:updates|surveys|projects|feedback|designs|documents|privacy|terms|admin|(?:updates|survey|page|document)\/[a-f0-9-]{36})?$/.test(
          page,
        ) ||
        !Number.isFinite(seconds) ||
        seconds < 0 ||
        seconds > 60
      )
        return res.sendStatus(400);
      const [, route, id] = page.split("/");
      if (id) {
        const type = {
          updates: "update",
          survey: "form",
          document: "document",
          page: "page",
        }[route];
        if (
          !db
            .prepare(
              "SELECT 1 FROM items WHERE id=? AND kind=? AND json_extract(body,'$.published')=1",
            )
            .get(id, type)
        )
          return res.sendStatus(204);
      }
      db.prepare(
        "INSERT INTO visits VALUES(?,?,?,?) ON CONFLICT(day,page) DO UPDATE SET views=views+excluded.views,seconds=seconds+excluded.seconds",
      ).run(day(), page, Number(view === true), seconds);
      traffic(db, req.body);
      res.sendStatus(204);
    });
    app.get("/api/admin/usage", authenticated, (req, res) => {
      sample();
      res.json({
        analytics: analytics(db),
        deployments: db
          .prepare("SELECT * FROM deployments ORDER BY rowid DESC")
          .all(),
        days: db
          .prepare(
            "SELECT daily.*, coalesce(sum(visits.views),0) views FROM daily LEFT JOIN visits USING(day) GROUP BY daily.day ORDER BY daily.day",
          )
          .all(),
        pages: db
          .prepare(
            "SELECT page,sum(views) views,round(sum(seconds)) seconds FROM visits GROUP BY page ORDER BY views DESC",
          )
          .all(),
      });
    });
  };
}
export function designs(app, db, signed, authenticated) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS designs(id TEXT PRIMARY KEY,file TEXT,name TEXT,version INTEGER,created INTEGER,body TEXT,published INTEGER DEFAULT 0,UNIQUE(file,version))",
  );
  // Existing files already identify version families. Private project labels
  // are independent from the titles of published snapshots.
  db.exec(
    "CREATE TABLE IF NOT EXISTS space_names(file TEXT PRIMARY KEY REFERENCES designs(id) ON DELETE CASCADE, title TEXT NOT NULL)",
  );
  const columns = db.prepare("PRAGMA table_info(designs)").all();
  for (const [col, spec] of Object.entries({
    owner: "TEXT NOT NULL DEFAULT 'admin'",
    shared: "INTEGER DEFAULT 0",
    pending: "INTEGER DEFAULT 0",
  })) {
    if (!columns.some((c) => c.name === col))
      db.exec("ALTER TABLE designs ADD COLUMN " + col + " " + spec);
  }
  const visibility = "shared=1 OR (?=1 AND (pending=1 OR published=1))";
  app.get("/api/community", signed, (req, res) => {
    const rows = db
      .prepare(
        "SELECT id,name,version,created,published,shared,pending,owner FROM designs WHERE " +
          visibility +
          " ORDER BY created DESC",
      )
      .all(+!!req.user.admin);
    const users = new Map(
      db
        .prepare("SELECT id,username,displayName,avatar FROM planners")
        .all()
        .map((u) => [u.id, u]),
    );
    res.json(
      rows.map(({ owner, pending, ...v }) => ({
        ...v,
        mine: owner === req.user.id,
        author:
          users.get(owner)?.displayName ||
          users.get(owner)?.username ||
          "Coordinator",
        avatar: users.get(owner)?.avatar,
        pending: req.user.admin ? pending : undefined,
      })),
    );
  });
  app.post("/api/community/:id/copy", signed, (req, res) => {
    const source = db
      .prepare("SELECT name,body,owner FROM designs WHERE id=? AND shared=1")
      .get(req.params.id);
    if (!source)
      return res
        .status(404)
        .json({ error: "This version is no longer shared." });
    const plan = JSON.parse(source.body),
      id = randomUUID(),
      now = Date.now();
    // Only clone assets referenced by the stored snapshot. Later unsharing or
    // editing must never invalidate the recipient's private version history.
    const images = new Map();
    db.exec("BEGIN IMMEDIATE");
    try {
      const clone = db.prepare(
        "INSERT INTO media(id,owner,created,filename,bytes) SELECT ?,?,?,'Screen image.webp',bytes FROM media WHERE id=? AND owner=?",
      );
      function copyImage(key) {
        if (!images.has(key)) {
          const next = randomUUID();
          if (!clone.run(next, req.user.id, now, key, source.owner).changes)
            throw Error("Missing screen image");
          images.set(key, next);
        }
        return images.get(key);
      }
      for (const item of plan.objects) {
        if (item.screen) item.screen = copyImage(item.screen);
        for (const display of Object.values(item.displays || {}))
          display.image = copyImage(display.image);
      }
      db.prepare(
        "INSERT INTO designs(id,file,name,version,created,owner,body) VALUES(?,?,?,1,?,?,?)",
      ).run(
        id,
        id,
        ("Copy of " + source.name).slice(0, 100),
        now,
        req.user.id,
        JSON.stringify(plan),
      );
      count(db, "copy", req.params.id);
      db.exec("COMMIT");
      res.json({ file: id });
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  });
  app.get("/api/community/:id", signed, (req, res) => {
    const row = db
      .prepare(
        "SELECT id,name,version,shared,body FROM designs WHERE id=? AND (" +
          visibility +
          ")",
      )
      .get(req.params.id, +!!req.user.admin);
    if (!row) return res.sendStatus(404);
    const { body, shared, ...meta } = row;
    if (shared && req.query.preview !== "1") count(db, "sharedView", row.id);
    res.json({
      ...meta,
      ...JSON.parse(body),
      layout: JSON.parse(
        db.prepare("SELECT plan FROM layout WHERE id=1").get().plan,
      ),
    });
  });
  app.post("/api/admin/review/:id", authenticated, (req, res) => {
    const action = req.body.action;
    if (!["approve", "decline", "withdraw"].includes(action))
      return res.sendStatus(400);
    const result = db
      .prepare(
        "UPDATE designs SET pending=0,published=? WHERE id=? AND " +
          (action === "withdraw" ? "published=1" : "pending=1"),
      )
      .run(+(action === "approve"), req.params.id);
    if (!result.changes)
      return res
        .status(409)
        .json({ error: "This version has changed. Refresh the dashboard." });
    res.json({ ok: true });
  });
  const fields = "id,file,name,version,created,published";
  app.post("/api/admin/space-projects/:file", signed, (req, res) => {
    const file = req.params.file;
    const { action, title, latest, published } = req.body;
    const current = db
      .prepare(
        "SELECT id FROM designs WHERE file=? AND owner=? ORDER BY version DESC LIMIT 1",
      )
      .get(file, req.user.id);
    if (!current) return res.sendStatus(404);
    if (
      action === "rename" &&
      typeof title === "string" &&
      title.trim() &&
      title.length <= 100
    ) {
      db.prepare(
        "INSERT INTO space_names(file,title) VALUES(?,?) ON CONFLICT(file) DO UPDATE SET title=excluded.title",
      ).run(file, title.trim());
      return res.json({ title: title.trim() });
    }
    if (action !== "delete" || !Array.isArray(published))
      return res.sendStatus(400);
    const publicIds = db
      .prepare("SELECT id FROM designs WHERE file=? AND published=1")
      .all(file);
    if (
      current.id !== latest ||
      publicIds.length !== published.length ||
      publicIds.some((r) => !published.includes(r.id))
    )
      return res.sendStatus(409);
    const result = db.prepare("DELETE FROM designs WHERE file=?").run(file);
    res.json({ deleted: result.changes });
  });
  for (const admin of [true, false]) {
    const path = admin ? "/api/admin/designs" : "/api/designs";
    const guard = admin ? signed : (req, res, next) => next();
    app.get(path, guard, (req, res) =>
      res.json(
        db
          .prepare(
            "SELECT " +
              fields +
              (admin
                ? ", shared,pending,(SELECT title FROM space_names WHERE file=designs.file) AS projectTitle"
                : "") +
              " FROM designs " +
              (admin ? "WHERE owner=?" : "WHERE published=1") +
              " ORDER BY created DESC,rowid DESC",
          )
          .all(...(admin ? [req.user.id] : [])),
      ),
    );
    app.get(path + "/:id", guard, (req, res) => {
      const row = db
        .prepare(
          "SELECT " +
            fields +
            ",body" +
            (admin ? ",shared,pending" : "") +
            " FROM designs WHERE id=?" +
            (admin ? " AND owner=?" : " AND published=1"),
        )
        .get(req.params.id, ...(admin ? [req.user.id] : []));
      if (!row) return res.sendStatus(404);
      if (!admin) count(db, "proposalView");
      const { body, ...meta } = row;
      res.json({
        ...meta,
        ...JSON.parse(body),
        ...(!admin
          ? {
              layout: JSON.parse(
                db.prepare("SELECT plan FROM layout WHERE id=1").get().plan,
              ),
            }
          : {}),
      });
    });
  }
  app.post("/api/admin/designs", signed, (req, res) => {
    const { file, name, objects, colors } = req.body;
    const plan = db.prepare("SELECT plan FROM layout WHERE id=1").get();
    if (
      (file !== undefined && typeof file !== "string") ||
      !plan ||
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 100 ||
      !Array.isArray(objects) ||
      objects.length > 300 ||
      !colors ||
      Array.isArray(colors) ||
      typeof colors !== "object"
    )
      return res.sendStatus(400);
    const rooms = JSON.parse(plan.plan).rooms.map((r) => r[0]);
    const color = (c) => typeof c === "string" && /^#[\da-f]{6}$/i.test(c);
    if (
      !Object.entries(colors).every(
        ([key, c]) =>
          rooms.includes(key.split("-")[0]) &&
          /^[A-Z](-\d+)?$/.test(key) &&
          color(c),
      ) ||
      !objects.every(
        (o) =>
          o &&
          typeof o.kind === "string" &&
          Object.hasOwn(catalog, o.kind) &&
          !Object.hasOwn(equipment, o.kind) &&
          validOptions(o) &&
          [o.x, o.z, o.angle].every(
            (v) => Number.isFinite(v) && Math.abs(v) <= 360,
          ) &&
          color(o.color),
      )
    )
      return res.sendStatus(400);
    const owns = db.prepare("SELECT 1 FROM media WHERE id=? AND owner=?");
    if (
      objects.some((o) => screenIds(o).some((id) => !owns.get(id, req.user.id)))
    )
      return res.sendStatus(403);
    const last =
      file &&
      db
        .prepare(
          "SELECT version,body FROM designs WHERE file=? AND owner=? ORDER BY version DESC LIMIT 1",
        )
        .get(file, req.user.id);
    if (file && !last) return res.sendStatus(400);
    const id = randomUUID(),
      created = Date.now(),
      version = (last?.version || 0) + 1;
    const body = JSON.stringify({
      colors,
      objects: objects.map(
        ({
          kind,
          x,
          z,
          angle,
          color,
          width,
          height,
          shelfShift,
          gear,
          offset,
          screen,
          diagonal,
          count,
          seats,
          role,
          seatGroup,
          partitions,
          displays,
          desks,
        }) => ({
          screen,
          diagonal,
          count,
          seats,
          role,
          seatGroup,
          partitions,
          displays,
          desks,
          width,
          height,
          shelfShift,
          gear,
          offset,
          kind,
          x,
          z,
          angle,
          color,
        }),
      ),
    });
    db.prepare(
      "INSERT INTO designs(id,file,name,version,created,owner,body) VALUES(?,?,?,?,?,?,?)",
    ).run(id, file || id, name.trim(), version, created, req.user.id, body);
    edits(
      db,
      last ? JSON.parse(last.body) : { objects: [], colors: {} },
      JSON.parse(body),
      JSON.parse(plan.plan).rooms,
    );
    res.json({
      id,
      created,
      version,
      name: name.trim(),
      file: file || id,
      published: 0,
    });
  });
  app.post("/api/admin/designs/:id", signed, (req, res) => {
    const id = req.params.id;
    const row = db
      .prepare(
        "SELECT published,shared,pending FROM designs WHERE id=? AND owner=?",
      )
      .get(id, req.user.id);
    if (!row) return res.sendStatus(404);
    const { published, shared, pending } = req.body;
    if (typeof shared === "boolean") row.shared = +shared;
    else if (typeof pending === "boolean" && !row.published) {
      if (pending && !row.pending) count(db, "review");
      row.pending = +pending;
    } else if (typeof published === "boolean") {
      if (published && !req.user.publisher) return res.sendStatus(403);
      row.published = +published;
      row.pending = 0;
    } else return res.sendStatus(400);
    db.prepare(
      "UPDATE designs SET published=?,shared=?,pending=? WHERE id=?",
    ).run(row.published, row.shared, row.pending, id);
    res.json(row);
  });
}
