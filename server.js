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
  db.prepare("INSERT OR REPLACE INTO items VALUES(?,?,?,?)").run(
    id,
    kind,
    JSON.stringify(body),
    Date.now(),
  );
  return id;
}
const app = express(),
  sessions = new Map();
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({
    "Content-Security-Policy":
      "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
  });
  if (req.method !== "GET" && req.get("X-Move") !== "1")
    return res.sendStatus(403);
  next();
});
app.use(express.json({ limit: "128kb" }));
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
function validQuestion(q) {
  if (typeof q === "string") return valid(q, 300);
  if (
    !q ||
    !valid(q.label, 300) ||
    typeof q.required !== "boolean" ||
    typeof q.section !== "string" ||
    q.section.length > 80
  )
    return false;
  if (q.type !== "choice") return ["short", "long"].includes(q.type);
  if (!valid(q.options, 2000)) return false;
  const options = q.options.split("\n");
  return (
    options.length >= 2 &&
    options.every((v) => valid(v, 300)) &&
    new Set(options).size === options.length
  );
}
function validAnswer(a, q) {
  if (typeof q === "string") return valid(a, 3000);
  if (!q.required && a === "") return true;
  return q.type === "choice"
    ? q.options.split("\n").includes(a)
    : valid(a, q.type === "short" ? 300 : 3000);
}
app.get("/api/public", (req, res) =>
  res.json(
    list("kind IN ('update','form') AND json_extract(body,'$.published')=1"),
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
  save("response", {
    title: data?.title || "General feedback",
    questions: questions.map((q) => (typeof q === "string" ? q : q.label)),
    answers,
    formId: id,
  });
  res.json({ ok: true });
});
const token = (req) => req.headers.cookie?.match(/(?:^|; )move=([^;]+)/)?.[1];
app.post("/api/login", limit(8), (req, res) => {
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 16)
    return fail(
      res,
      "Set ADMIN_PASSWORD to at least 16 characters on the server.",
    );
  if (
    !valid(req.body.password) ||
    !timingSafeEqual(hash(password), hash(req.body.password))
  )
    return res.status(401).json({ error: "Incorrect password." });
  const key = randomUUID();
  for (const [id, time] of sessions) if (time < Date.now()) sessions.delete(id);
  sessions.set(key, Date.now() + 28800000);
  res
    .cookie("move", key, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      maxAge: 28800000,
    })
    .json({ ok: true });
});
app.use("/api/admin", (req, res, next) =>
  sessions.get(token(req)) > Date.now()
    ? next()
    : res.status(401).json({ error: "Please sign in." }),
);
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
app.get("/api/admin", (req, res) => res.json(list()));
app.post("/api/admin/logout", (req, res) => {
  sessions.delete(token(req));
  res.clearCookie("move").json({ ok: true });
});
app.post("/api/admin/save", (req, res) => {
  const { id, kind, title, text, questions, published } = req.body;
  if (
    !["project", "meeting", "update", "form"].includes(kind) ||
    !valid(title, 160) ||
    !valid(text, 30000) ||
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
      "Check each question. Single choice needs at least two distinct, nonempty options.",
    );
  res.json({
    id: save(
      kind,
      {
        title,
        text,
        questions: kind === "form" ? questions : undefined,
        published: published === true,
      },
      id || undefined,
    ),
  });
});
app.post(
  "/api/admin/file",
  multer({ dest: dir + "/files", limits: { fileSize: 25000000 } }).single(
    "file",
  ),
  (req, res) => {
    if (!req.file) return fail(res);
    save("file", {
      title: req.file.originalname,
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
app.use((err, req, res, next) =>
  fail(
    res,
    err.code === "LIMIT_FILE_SIZE"
      ? "File too large."
      : "Request failed. Check the file or input.",
  ),
);
app.listen(process.env.PORT || 3000, () =>
  console.log("Move portal listening"),
);
