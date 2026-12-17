import { compress } from "./studio.js";
import multer from "multer";
import { randomUUID } from "node:crypto";
const text = (s, max = 160) =>
  typeof s === "string" && !!s.trim() && s.length <= max;
const optional = (s, max) => typeof s === "string" && s.length <= max;
function validate(boards) {
  return (
    Array.isArray(boards) &&
    boards.every(
      (b) =>
        b &&
        text(b.name) &&
        (b.columns == null ||
          (Array.isArray(b.columns) &&
            b.columns.length > 0 &&
            b.columns.length <= 24 &&
            b.columns.every((x) => text(x, 60)))) &&
        Array.isArray(b.tasks) &&
        Array.isArray(b.photos) &&
        b.tasks.every(
          (t) =>
            t &&
            text(t.title) &&
            optional(t.detail, 5000) &&
            optional(t.assignee, 100) &&
            optional(t.due, 10) &&
            Number.isInteger(t.status) &&
            t.status >= 0 &&
            t.status < (b.columns?.length ?? 3),
        ) &&
        b.photos.every(
          (photo) =>
            photo && text(photo.id, 64) && optional(photo.caption, 300),
        ),
    )
  );
}
function publicBoards(boards) {
  return boards
    .filter((b) => b.shareTasks === true || b.sharePhotos === true)
    .map((b) => ({
      name: b.name,
      columns: b.shareTasks === true ? b.columns : undefined,
      tasks:
        b.shareTasks === true
          ? b.tasks.map(({ title, status }) => ({ title, status }))
          : [],
      photos:
        b.sharePhotos === true
          ? b.photos.map(({ id, caption }) => ({ id, caption }))
          : [],
    }));
}
export function publicProject({ title, id, created, boards }) {
  return { kind: "project", title, id, created, boards: publicBoards(boards) };
}
function mime(bytes) {
  if (bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a")
    return "image/png";
  if (bytes.subarray(0, 3).toString("hex") === "ffd8ff") return "image/jpeg";
  if (
    bytes.subarray(0, 4).toString() === "RIFF" &&
    bytes.subarray(8, 12).toString() === "WEBP"
  )
    return "image/webp";
  throw Error("Use JPEG, PNG or WebP images.");
}
export function installBoards(app, db, get, save, authenticated) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, project TEXT, mime TEXT, bytes BLOB)",
  );
  const upload = multer({
    limits: {
      fileSize: 5 * 1024 * 1024,
      files: 6,
      fields: 5,
      fieldSize: 1048576,
    },
  }).array("photos", 6);
  app.post("/api/admin/project", authenticated, upload, async (req, res) => {
    const { id = randomUUID(), title, text: notes } = req.body;
    const previous = get(id);
    if (
      !text(title) ||
      !optional(notes, 30000) ||
      (req.body.id !== undefined && previous?.kind !== "project")
    )
      return res.sendStatus(400);
    const boards = JSON.parse(req.body.boards);
    if (!validate(boards))
      return res.status(400).json({
        error: "Each board needs a name and each task needs a title.",
      });
    const pins = JSON.parse(req.body.pins || "[]");
    if (
      !Array.isArray(pins) ||
      !pins.every((x) => typeof x === "string" && x.length <= 60)
    )
      return res.sendStatus(400);
    for (const [i, f] of req.files.entries())
      f.buffer = await compress(f.buffer, req, i);
    const existing = new Set(
      db
        .prepare("SELECT id FROM photos WHERE project=?")
        .all(id)
        .map((r) => r.id),
    );
    const uploads = new Set(req.files.map((_, i) => "upload:" + i));
    db.exec("BEGIN");
    try {
      for (const b of boards)
        for (const photo of b.photos) {
          if (uploads.delete(photo.id)) {
            const bytes = req.files[Number(photo.id.slice(7))].buffer;
            photo.id = randomUUID();
            db.prepare("INSERT INTO photos VALUES(?,?,?,?)").run(
              photo.id,
              id,
              mime(bytes),
              bytes,
            );
          } else if (!existing.delete(photo.id)) throw Error();
        }
      for (const key of existing)
        db.prepare("DELETE FROM photos WHERE id=?").run(key);
      save(
        "project",
        {
          title,
          text: notes,
          boards,
          pins,
          published: publicBoards(boards).length > 0,
        },
        id,
      );
      db.exec("COMMIT");
      res.json({ id });
    } catch {
      db.exec("ROLLBACK");
      res.status(400).json({
        error:
          "Check your images. Use JPEG, PNG or WebP. Reload if this project changed.",
      });
    }
  });
  app.get(["/api/admin/photo/:id", "/api/photo/:id"], (req, res) => {
    const photo = db
      .prepare("SELECT * FROM photos WHERE id=?")
      .get(req.params.id);
    if (!photo) return res.sendStatus(404);
    const send = () => res.type(photo.mime).send(Buffer.from(photo.bytes));
    if (req.path.startsWith("/api/admin/"))
      return authenticated(req, res, send);
    const project = JSON.parse(get(photo.project).body);
    if (
      !project.published ||
      !publicBoards(project.boards).some((b) =>
        b.photos.some((x) => x.id === photo.id),
      )
    )
      return res.sendStatus(404);
    send();
  });
  db.exec(
    "CREATE TRIGGER IF NOT EXISTS remove_photos AFTER DELETE ON items WHEN OLD.kind='project' BEGIN DELETE FROM photos WHERE project=OLD.id; END",
  );
}
