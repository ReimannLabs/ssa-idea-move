import { categories } from "./furniture.js";
import sharp from "sharp";
import multer from "multer";
import { randomUUID } from "node:crypto";
import catalog from "./fontCatalog.json" with { type: "json" };
const jobs = new Map();
export function stage(req, i, phase) {
  const transfer = req.get("X-Transfer");
  if (!transfer || transfer.length > 60) return;
  const id = req.user.id + ":" + transfer;
  if (!jobs.has(id)) {
    jobs.set(id, []);
    setTimeout(() => jobs.delete(id), 120000).unref();
  }
  jobs.get(id)[i] = phase;
}
export async function compress(input, req, i = 0, max = 2000) {
  stage(req, i, "Decoding");
  const image = sharp(input, {
    limitInputPixels: 50000000,
    animated: !req.body.square,
  }).rotate();
  const meta = await image.metadata();
  if (
    !["jpeg", "png", "gif", "webp", "heif", "tiff", "avif"].includes(
      meta.format,
    )
  )
    throw Error();
  if (req.body.square) {
    const { Zoom, Horizontal, Vertical } = JSON.parse(req.body.square);
    if (
      ![Zoom, Horizontal, Vertical].every(Number.isFinite) ||
      Zoom < 1 ||
      Zoom > 4 ||
      Horizontal < 0 ||
      Horizontal > 100 ||
      Vertical < 0 ||
      Vertical > 100
    )
      throw Error();
    const { width, height } = meta.autoOrient || meta;
    const size = Math.max(1, Math.floor(Math.min(width, height) / Zoom));
    image.extract({
      left: Math.round(((width - size) * Horizontal) / 100),
      top: Math.round(((height - size) * Vertical) / 100),
      width: size,
      height: size,
    });
  }
  stage(req, i, "Compressing");
  const bytes = await image
    .resize({
      width: max,
      height: max,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 84 })
    .toBuffer();
  stage(req, i, "Saving");
  return bytes;
}
const str = (x, max) => typeof x === "string" && x.length <= max;
const media = (x) => !x || (typeof x === "string" && /^[a-f0-9-]{36}$/.test(x));
const models = new Set(Object.values(categories).flat());
function validVisual(v) {
  return (
    v &&
    media(v.image) &&
    (v.asset == null || (!v.image && models.has(v.asset)))
  );
}
function validImages(q) {
  if (!validVisual(q) || !media(q.heading)) return false;
  if (q.choiceMedia === undefined) return true;
  if (
    !["multi", "choice"].includes(q.type) ||
    typeof q.options !== "string" ||
    !Array.isArray(q.choiceMedia)
  )
    return false;
  const labels = new Set(q.options.split("\n"));
  return q.choiceMedia.every((m) => validVisual(m) && labels.delete(m.label));
}
function slides(ids = []) {
  return (
    Array.isArray(ids) &&
    ids.length <= 20 &&
    ids.every((id) => id && media(id)) &&
    new Set(ids).size === ids.length
  );
}
export const extraKinds = ["site", "page", "document"];
export function extra(kind, b) {
  if (
    kind === "site" &&
    str(b.name, 100) &&
    media(b.avatar) &&
    slides(b.heroPhotos) &&
    slides(b.loginPhotos) &&
    Array.isArray(b.facts) &&
    b.facts.length <= 16 &&
    b.facts.every(
      (f) =>
        Array.isArray(f) &&
        f.length === 2 &&
        f.every((t) => str(t, 100) && t.trim()),
    )
  )
    return {
      heroPhotos: b.heroPhotos ?? [],
      loginPhotos: b.loginPhotos ?? [],
      name: b.name,
      avatar: b.avatar,
      facts: b.facts,
    };
  if (
    kind === "document" &&
    b.content?.type === "doc" &&
    Array.isArray(b.content.content)
  )
    return { content: b.content };
  if (
    kind === "page" &&
    Array.isArray(b.blocks) &&
    b.blocks.length <= 80 &&
    b.blocks.every(
      (k) =>
        ["Heading", "Text", "Image", "Button", "Divider"].includes(k.type) &&
        [1, 2, 3, 4].includes(k.width) &&
        str(k.text, 5000) &&
        str(k.href, 1024) &&
        media(k.image) &&
        (!k.align || ["left", "right", "center"].includes(k.align)) &&
        [k.background, k.color].every((x) => !x || /^#[a-f0-9]{6}$/i.test(x)) &&
        (!k.href || /^(https?:\/\/|\/(?![\/\\]))/i.test(k.href)),
    )
  )
    return { blocks: b.blocks, header: !!b.header, footer: !!b.footer };
  if (
    kind === "form" &&
    (!media(b.banner) ||
      !Array.isArray(b.questions) ||
      !b.questions.every(validImages))
  )
    return null;
  return extraKinds.includes(kind)
    ? null
    : kind === "form"
      ? { banner: b.banner }
      : {};
}
export function installStudio(app, db, authenticated, list, signed) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY,bytes BLOB, created INTEGER);CREATE TABLE IF NOT EXISTS fonts(name TEXT PRIMARY KEY,bytes BLOB)",
  );
  if (
    !db
      .prepare("PRAGMA table_info(media)")
      .all()
      .some((c) => c.name === "owner")
  )
    db.exec("ALTER TABLE media ADD COLUMN owner TEXT NOT NULL DEFAULT 'admin'");
  db.exec(`CREATE TABLE IF NOT EXISTS screen_library(id TEXT PRIMARY KEY);
 DROP VIEW IF EXISTS design_images; CREATE VIEW design_images AS SELECT d.id design,o.key idx,json_extract(o.value,'$.screen') image,'TV' device FROM designs d ,json_each(d.body,'$.objects') o WHERE json_extract(o.value,'$.screen') IS NOT NULL
 UNION ALL SELECT d.id,o.key,json_extract(a.value,'$.image'),CASE WHEN a.key='tv' THEN 'TV' WHEN a.key LIKE 'imac-%' THEN 'iMac' WHEN a.key LIKE '%mini%' THEN 'Monitor' ELSE 'MacBook' END FROM designs d,json_each(d.body,'$.objects') o,json_each(o.value,'$.displays') a`);
  app.get("/api/admin/screens", signed, (req, res) =>
    res.json(
      db
        .prepare(
          "SELECT id,filename FROM media WHERE owner=? AND (id IN (SELECT id FROM screen_library) OR id IN (SELECT image FROM design_images)) ORDER BY created DESC",
        )
        .all(req.user.id),
    ),
  );
  app.get("/api/login-photos", (req, res) =>
    res.json(
      list("kind='site' AND json_extract(body,'$.published')=1")[0]
        ?.loginPhotos || [],
    ),
  );
  app.get("/api/media/:id", (req, res) => {
    const id = req.params.id;
    const shared = list(
      "kind IN ('form','page','site','document') AND json_extract(body,'$.published')=1",
    ).some(
      (i) =>
        (i.kind === "document" &&
          JSON.stringify(i.content).includes(
            JSON.stringify("/api/admin/media/" + id),
          )) ||
        i.avatar === id ||
        i.heroPhotos?.includes(id) ||
        i.loginPhotos?.includes(id) ||
        i.banner === id ||
        i.questions?.some(
          (q) =>
            q.image === id ||
            q.heading === id ||
            q.choiceMedia?.some((m) => m.image === id),
        ) ||
        i.blocks?.some((k) => k.image === id),
    );
    if (
      !shared &&
      !db
        .prepare(
          "SELECT 1 FROM designs d JOIN design_images img ON img.design=d.id WHERE d.published=1 AND img.image=? LIMIT 1",
        )
        .get(id)
    )
      return res.sendStatus(404);
    send(id, res);
  });
  function send(id, res) {
    const row = db.prepare("SELECT bytes FROM media WHERE id=?").get(id);
    if (!row) return res.sendStatus(404);
    res.type("image/webp").send(Buffer.from(row.bytes));
  }
  app.get("/api/admin/media/:id", signed, (req, res) => {
    const id = req.params.id;
    if (
      !db
        .prepare("SELECT 1 FROM media WHERE id=? AND owner=?")
        .get(id, req.user.id) &&
      !db
        .prepare("SELECT 1 FROM planners WHERE avatar=? AND disabled=0")
        .get(id) &&
      !db
        .prepare(
          "SELECT 1 FROM designs d JOIN design_images img ON img.design=d.id WHERE (d.shared=1 OR (?=1 AND (d.pending=1 OR d.published=1))) AND img.image=? LIMIT 1",
        )
        .get(+!!req.user.admin, id)
    )
      return res.sendStatus(404);
    send(id, res);
  });
  app.get("/api/admin/transfer/:id", signed, (req, res) =>
    res.json(jobs.get(req.user.id + ":" + req.params.id) || []),
  );
  app.post(
    "/api/admin/media",
    signed,
    multer({ limits: { fileSize: 25000000, files: 1 } }).single("file"),
    async (req, res) => {
      const id = randomUUID();
      const bytes = await compress(
        req.file.buffer,
        req,
        0,
        req.body.square ? 960 : 2000,
      );
      db.prepare(
        "INSERT INTO media(id,bytes,created,owner,filename) VALUES(?,?,?,?,?)",
      ).run(
        id,
        bytes,
        Date.now(),
        req.user.id,
        req.file.originalname.replace(/\.[^.]+$/, "").slice(0, 140) + ".webp",
      );
      if (req.body.display === "1")
        db.prepare("INSERT INTO screen_library VALUES(?)").run(id);
      res.json({ id });
    },
  );
  app.get("/api/doc-font/:name", (req, res) => {
    const name = req.params.name;
    if (
      !Object.hasOwn(catalog, name) ||
      !list("kind='document' AND json_extract(body,'$.published')=1").some(
        (d) => JSON.stringify(d.content).includes(JSON.stringify(name)),
      )
    )
      return res.sendStatus(404);
    const row = db.prepare("SELECT bytes FROM fonts WHERE name=?").get(name);
    if (!row) return res.sendStatus(404);
    res.type("font/ttf").send(Buffer.from(row.bytes));
  });
  app.get("/api/admin/fonts", authenticated, (req, res) =>
    res.json(Object.keys(catalog)),
  );
  app.get("/api/admin/fonts/:name", authenticated, async (req, res) => {
    const name = req.params.name;
    if (!Object.hasOwn(catalog, name)) return res.sendStatus(404);
    let row = db.prepare("SELECT bytes FROM fonts WHERE name=?").get(name);
    if (!row) {
      const url = new URL(catalog[name]);
      if (url.origin !== "https://fonts.gstatic.com")
        return res.sendStatus(400);
      const r = await fetch(url, {
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) return res.sendStatus(502);
      const bytes = Buffer.from(await r.arrayBuffer());
      if (
        bytes.length > 30000000 ||
        ![0x00010000, 0x4f54544f, 0x74746366].includes(bytes.readUInt32BE(0))
      )
        return res.sendStatus(502);
      db.prepare("INSERT OR IGNORE INTO fonts VALUES(?,?)").run(name, bytes);
      row = { bytes };
    }
    res.type("font/ttf").send(Buffer.from(row.bytes));
  });
}
