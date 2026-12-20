import { count } from "./analytics.js";
import { randomBytes } from "node:crypto";
import express from "express";
import sharp from "sharp";

export function installRenders(app, db, signed, limit) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS shared_renders (id TEXT PRIMARY KEY, owner TEXT, author TEXT, created INTEGER, image BLOB)",
  );
  const base = "/api/admin/renders";
  app.get(base, signed, (req, res) =>
    res.json(
      db
        .prepare(
          "SELECT id,created FROM shared_renders WHERE owner=? AND image IS NOT NULL ORDER BY created DESC",
        )
        .all(req.user.id),
    ),
  );
  app.post(
    base,
    signed,
    (req, res, next) => (req.user.publisher ? next() : res.sendStatus(403)),
    limit(30),
    express.raw({ type: "image/png", limit: "36mb" }),
    async (req, res) => {
      if (!Buffer.isBuffer(req.body)) return res.sendStatus(400);
      const png = sharp(req.body, { limitInputPixels: 3840 * 2160 });
      const { format, width, height, pages } = await png.metadata();
      if (
        format !== "png" ||
        pages > 1 ||
        ![1280, 1920, 3840].includes(width) ||
        height !== (width * 9) / 16
      )
        return res.sendStatus(400);
      const bytes = await png.png().toBuffer();
      const created = Date.now();
      // Keep deleted keys forever. The unique constraint arbitrates concurrent inserts.
      const insert = db.prepare(
        "INSERT INTO shared_renders VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
      );
      let id;
      do {
        id = randomBytes(24).toString("hex");
      } while (
        !insert.run(id, req.user.id, req.user.username, created, bytes).changes
      );
      count(db, "share");
      res.json({ id, created });
    },
  );
  app.delete(base + "/:id", signed, (req, res) => {
    const result = db
      .prepare(
        "UPDATE shared_renders SET image=NULL,author=NULL,owner=NULL,created=NULL WHERE id=? AND owner=?",
      )
      .run(req.params.id, req.user.id);
    res.sendStatus(result.changes ? 204 : 404);
  });
  app.get("/renders/:id/image", (req, res) => {
    const row = db
      .prepare("SELECT image FROM shared_renders WHERE id=?")
      .get(req.params.id);
    if (!row?.image) return res.sendStatus(row ? 410 : 404);
    res.type("png").send(Buffer.from(row.image));
  });
  app.get("/renders/:id", (req, res) => {
    const row = db
      .prepare("SELECT id,author,created FROM shared_renders WHERE id=?")
      .get(req.params.id);
    if (!row) return res.sendStatus(404);
    const date = new Date(row.created);
    if (row.author) count(db, "renderView");
    const author = row.author
      ?.replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
    res
      .status(author ? 200 : 410)
      .send(
        `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Floorplan render · DCE Idea School</title><link rel="stylesheet" href="/render.css"><main>${author ? `<img alt="Floorplan render" src="/renders/${row.id}/image"><p>Exported by <strong>${author}</strong> · <time datetime="${date.toISOString()}">${date.toUTCString()}</time></p>` : "<p>This image has been deleted.</p>"}</main></html>`,
      );
  });
}
