import { installSupport } from "./support.js";
import { installLab } from "./lab.js";
import { plannerTelemetry } from "./analytics.js";
import { installRenders } from "./renders.js";
import { inventory } from "./inventory.js";
import { accounts } from "./accounts.js";
import { recordDeployment, usage, designs } from "./planning.js";
import { compress, extra, extraKinds, installStudio } from "./studio.js";
import { writeFile } from "node:fs/promises";
import { decodePlan } from "./space.js";
import { expand, validQuestion, validAnswer } from "./questions.js";
import { installBoards, publicProject } from "./boards.js";
import { scryptSync } from "node:crypto";
import { summarize } from "./results.js";
import express from "express";
import { DatabaseSync } from "node:sqlite";
import { randomUUID, timingSafeEqual, createHash } from "node:crypto";
import { mkdirSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import { parse } from "csv-parse/sync";

const dir = resolve(process.env.DATA_DIR || "data");
mkdirSync(dir + "/files", { recursive: true });
const db = new DatabaseSync(dir + "/move.db");
db.exec(
  "CREATE TABLE IF NOT EXISTS items(id TEXT PRIMARY KEY, kind TEXT, body TEXT, created INTEGER)",
);
const get = (id) => db.prepare("SELECT * FROM items WHERE id=?").get(id);
function list(where = "1", ...params) {
  return db
    .prepare("SELECT * FROM items WHERE " + where + " ORDER BY created DESC")
    .all(...params)
    .map(({ id, kind, body, created }) => ({
      ...JSON.parse(body),
      id,
      kind,
      created,
    }));
}
function save(kind, body, id = randomUUID()) {
  db.prepare(
    "INSERT INTO items VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET kind=excluded.kind, body=excluded.body, created=excluded.created",
  ).run(id, kind, JSON.stringify(body), Date.now());
  return id;
}
const app = express();
app.disable("x-powered-by");
const metrics = usage(app, db, dir);
app.use((req, res, next) => {
  res.once("finish", () => {
    if (
      res.statusCode >= 400 &&
      !res.locals.reported &&
      !(res.statusCode === 401 && req.route?.path === "/api/session")
    )
      report(
        "HTTP",
        String(res.statusCode),
        req.method + " " + (req.route?.path || "unmatched"),
      );
  });
  next();
});
app.use((req, res, next) => {
  res.set({
    "Content-Security-Policy":
      "default-src 'self'; img-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
  });
  if (req.method !== "GET" && req.get("X-Move") !== "1")
    return res.sendStatus(403);
  next();
});
app.use(express.json({ limit: "2mb" }));
const fail = (res, error = "Check the submitted fields.") =>
  res.status(400).json({ error });
const valid = (v, n = 10000) =>
  typeof v === "string" && !!v.trim() && v.length <= n;
const limit = (limit) =>
  rateLimit({
    windowMs: 60000,
    limit,
    message: { error: "Too many requests. Try again in a minute." },
  });
const hash = (s) => createHash("sha256").update(s).digest();
function safeItem({ pinHash, ...item }) {
  return { ...item, requiresCode: !!pinHash };
}
function codeHash(code, salt = randomUUID()) {
  return salt + ":" + scryptSync(code, salt, 32).toString("hex");
}
const wrongCodes = new Map();
app.get("/api/public", (req, res) =>
  res.json(
    list(
      "kind IN ('update','form','project','page','site','document') AND json_extract(body,'$.published')=1",
    ).map((i) => (i.kind === "project" ? publicProject(i) : safeItem(i))),
  ),
);
app.post("/api/respond", limit(150), (req, res) => {
  const { id, answers } = req.body;
  const form = typeof id === "string" && get(id);
  const data = form?.kind === "form" && JSON.parse(form.body);
  const questions =
    id === "feedback" ? ["Your feedback"] : data?.published && data.questions;
  if (
    !questions ||
    !Array.isArray(answers) ||
    answers.length !== questions.length ||
    !answers.every((a, i) => validAnswer(a, questions[i]))
  )
    return fail(res, "This form is unavailable or incomplete.");
  if (data?.pinHash) {
    const attempts = wrongCodes.get(id);
    const recent =
      attempts?.until > Date.now()
        ? attempts
        : { until: Date.now() + 60000, count: 0 };
    if (recent.count >= 12)
      return res
        .status(429)
        .json({ error: "Too many incorrect codes. Try again in a minute." });
    const code = req.body.code;
    if (
      typeof code !== "string" ||
      !/^\d{4}$/.test(code) ||
      !timingSafeEqual(
        hash(codeHash(code, data.pinHash.split(":")[0])),
        hash(data.pinHash),
      )
    ) {
      recent.count++;
      wrongCodes.set(id, recent);
      return fail(
        res,
        "Incorrect survey code. Check the four digits and try again.",
      );
    }
  }
  const expanded = expand(questions, answers);
  save("response", {
    title: data?.title || "General feedback",
    questions: expanded.map((q) => q.label),
    answers: expanded.map((q) => q.answer),
    formId: id,
  });
  res.json({ ok: true });
});
const { signed, authenticated } = accounts(app, db, limit);
const report = installSupport(app, db, signed, authenticated, limit);
metrics(authenticated, limit);
plannerTelemetry(app, db, signed, limit);
designs(app, db, signed, authenticated);
installRenders(app, db, signed, limit);
installStudio(app, db, authenticated, list, signed);
installBoards(app, db, get, save, authenticated);

// The NAS retains the private layout across container replacements.
db.exec(
  "CREATE TABLE IF NOT EXISTS layout (id INTEGER PRIMARY KEY, plan TEXT NOT NULL)",
);
app.get("/api/admin/space", signed, (req, res) => {
  const row = db.prepare("SELECT plan FROM layout WHERE id=1").get();
  res.json(row ? JSON.parse(row.plan) : null);
});
app.use("/api/admin", authenticated);
installLab(app, db);
inventory(app, db, list);
app.post("/api/admin/space", limit(8), (req, res) => {
  let plan;
  try {
    plan = decodePlan(req.body.code);
  } catch {
    return fail(res, "Check the layout file and try again.");
  }
  if (
    !db
      .prepare("INSERT OR IGNORE INTO layout VALUES(1,?)")
      .run(JSON.stringify(plan)).changes
  )
    return fail(res, "A layout is already saved. Refresh to view it.");
  res.json(plan);
});
app.get("/api/admin/live/:id", (req, res) => {
  const record = get(req.params.id);
  const form = record?.kind === "form" && JSON.parse(record.body);
  if (!form?.published) return res.sendStatus(404);
  const records = list(
    "kind='response' AND json_extract(body,'$.formId')=?",
    record.id,
  );
  const { charts } = summarize(form.questions, records);
  res.json({ title: form.title, charts });
});
app.get("/api/admin", (req, res) => res.json(list().map(safeItem)));
function publicationDate(kind, published, id) {
  if (!["update", "form"].includes(kind) || published !== true) return;
  const prior = id && get(id);
  if (prior) {
    const body = JSON.parse(prior.body);
    if (body.published) return body.publishedAt || prior.created;
  }
  return Date.now();
}
app.post("/api/admin/save", (req, res) => {
  const { id, kind, title, text, questions, published } = req.body;
  if (
    !["meeting", "update", "form", ...extraKinds].includes(kind) ||
    !valid(title, 160) ||
    (!extraKinds.includes(kind) && !valid(text, 30000)) ||
    (id && (typeof id !== "string" || get(id)?.kind !== kind))
  )
    return fail(res);
  if (
    kind === "form" &&
    (!Array.isArray(questions) ||
      !questions.length ||
      questions.length > 10 ||
      !questions.every(validQuestion))
  )
    return fail(
      res,
      "Check each question. Use distinct choices, valid selection limits and an increasing scale. Grids need at least two topics.",
    );
  const props = extra(kind, req.body);
  if (!props) return fail(res, "Check your fields, links and images.");
  let pinHash;
  if (kind === "form" && req.body.protect) {
    const pin = req.body.pin;
    if (pin && typeof pin === "string" && /^\d{4}$/.test(pin))
      pinHash = codeHash(pin);
    else if (!pin && id) pinHash = JSON.parse(get(id).body).pinHash;
    if (!pinHash) return fail(res, "Enter a four-digit survey code.");
  }
  res.json({
    id: save(
      kind,
      {
        title,
        ...props,
        publishedAt: publicationDate(kind, published, id),
        pinHash,
        text,
        questions: kind === "form" ? questions : undefined,
        published:
          kind === "site" ||
          (["update", "page", "form", "document"].includes(kind) &&
            published === true),
      },
      kind === "site" ? "site" : id || undefined,
    ),
  });
});
app.post(
  "/api/admin/file",
  multer({ dest: dir + "/files", limits: { fileSize: 25000000 } }).single(
    "file",
  ),
  async (req, res) => {
    if (!req.file) return fail(res);
    let title = req.file.originalname;
    if (
      req.file.mimetype.startsWith("image/") ||
      /\.(jpe?g|gif|png|webp|heic|avif|tiff?)$/i.test(title)
    ) {
      try {
        await writeFile(req.file.path, await compress(req.file.path, req));
        title = title.replace(/\.[^.]+$/, "") + ".webp";
      } catch {
        unlinkSync(req.file.path);
        return fail(res, "Unsupported image. Use JPEG, PNG, GIF or WebP.");
      }
    }
    save("file", {
      title,
      path: req.file.filename,
      text: String(req.body.folder || "General").slice(0, 100),
    });
    res.json({ ok: true });
  },
);
app.get("/api/admin/file/:id", (req, res) => {
  const item = get(req.params.id);
  if (item?.kind !== "file") return res.sendStatus(404);
  const { title, path } = JSON.parse(item.body);
  res.download(dir + "/files/" + path, title, {
    headers: { "Content-Type": "application/octet-stream" },
  });
});
app.post(
  "/api/admin/import",
  multer({ limits: { fileSize: 1000000 } }).single("file"),
  (req, res) => {
    let questions, rows;
    try {
      [questions, ...rows] = parse(req.file.buffer, {
        bom: true,
        skip_empty_lines: true,
      });
      if (
        !rows.length ||
        rows.length > 1000 ||
        questions.length > 50 ||
        !questions.every((q) => valid(q, 300))
      )
        throw Error();
    } catch {
      return fail(
        res,
        "Use a CSV with a header, up to 50 columns and 1–1,000 matching rows.",
      );
    }
    db.exec("BEGIN");
    try {
      const batch = randomUUID();
      for (const answers of rows)
        save("response", {
          title: req.file.originalname,
          batch,
          questions,
          answers,
        });
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    res.json({ count: rows.length });
  },
);
app.delete("/api/admin/:id", (req, res) => {
  const item = get(req.params.id);
  if (item?.kind === "file")
    unlinkSync(dir + "/files/" + JSON.parse(item.body).path);
  db.prepare("DELETE FROM items WHERE id=?").run(req.params.id);
  res.json({ ok: true });
});
app.use("/api", (req, res) => res.sendStatus(404));
app.use(express.static("dist"));
app.get("/{*path}", (req, res) => res.sendFile(resolve("dist/index.html")));
app.use((err, req, res, next) => {
  res.locals.reported = true;
  const frame = String(err.stack || "").match(
    /\/(server|accounts|studio|space|boards|analytics|inventory|renders|support|questions|planning)\.js:(\d+):(\d+)/,
  );
  report(
    "Server",
    [
      "TypeError",
      "SyntaxError",
      "RangeError",
      "ReferenceError",
      "MulterError",
    ].includes(err.name)
      ? err.name
      : "Error",
    (req.route?.path || "request") + (frame ? " · " + frame[0] : ""),
  );
  next(err);
});
app.use((err, req, res, next) =>
  fail(
    res,
    err.code === "LIMIT_FILE_SIZE"
      ? "File too large."
      : "Request failed. Check the file or input.",
  ),
);
app.listen(process.env.PORT || 3000, () => {
  recordDeployment(db);
  console.log("Move portal listening");
});
