import { count, memberDay } from "./analytics.js";
import {
  randomUUID,
  randomBytes,
  createHash,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
const hash = (s) => createHash("sha256").update(s).digest();
const token = (req) => req.headers.cookie?.match(/(?:^|; *)move=([^;]+)/)?.[1];
const normalize = (v) => (typeof v === "string" ? v.trim().toLowerCase() : "");
export function accounts(app, db, limit) {
  db.exec(`CREATE TABLE IF NOT EXISTS planners (
 id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, password TEXT,
 invite TEXT,expires INTEGER, publisher INTEGER DEFAULT 0, disabled INTEGER DEFAULT 0)`);
  const fields = db.prepare("PRAGMA table_info(planners)").all();
  for (const key of ["displayName", "avatar"])
    if (!fields.some((c) => c.name === key))
      db.exec("ALTER TABLE planners ADD COLUMN " + key + " TEXT");
  if (!fields.some((c) => c.name === "archived"))
    db.exec(
      "ALTER TABLE planners ADD COLUMN archived INTEGER NOT NULL DEFAULT 0",
    );
  const sessions = new Map();
  const find = db.prepare("SELECT * FROM planners WHERE username=?");
  function session(res, req, id) {
    memberDay(db, id, true);
    const key = randomUUID();
    sessions.delete(token(req));
    for (const [sid, s] of sessions)
      if (s.until < Date.now()) sessions.delete(sid);
    sessions.set(key, { id, until: Date.now() + 28800000 });
    res
      .cookie("move", key, {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV === "production",
        maxAge: 28800000,
      })
      .json({ ok: true });
  }
  function signed(req, res, next) {
    const s = sessions.get(token(req));
    if (s?.until > Date.now()) {
      const user =
        s.id === "admin"
          ? { id: "admin", username: "admin", admin: true, publisher: true }
          : db
              .prepare(
                "SELECT id,username,publisher,displayName,avatar FROM planners WHERE id=? AND archived=0 AND disabled=0 AND password IS NOT NULL",
              )
              .get(s.id);
      if (user) {
        req.user = user;
        const today = Math.floor(Date.now() / 86400000);
        if (s.active !== today) {
          memberDay(db, s.id);
          s.active = today;
        }
        return next();
      }
    }
    res.status(401).json({ error: "Please sign in." });
  }
  const authenticated = (req, res, next) =>
    signed(req, res, () =>
      req.user.admin
        ? next()
        : res.status(403).json({ error: "Coordinator access required." }),
    );
  app.post("/api/profile", signed, (req, res) => {
    if (req.user.admin) return res.sendStatus(403);
    const { displayName, avatar } = req.body;
    if (
      typeof displayName !== "string" ||
      displayName.trim().length > 100 ||
      (avatar != null &&
        (typeof avatar !== "string" ||
          !db
            .prepare("SELECT 1 FROM media WHERE id=? AND owner=?")
            .get(avatar, req.user.id)))
    )
      return res
        .status(400)
        .json({ error: "Check your display name and picture." });
    db.prepare("UPDATE planners SET displayName=?,avatar=? WHERE id=?").run(
      displayName.trim(),
      avatar || null,
      req.user.id,
    );
    res.json({
      ...req.user,
      displayName: displayName.trim(),
      avatar: avatar || null,
    });
  });
  app.get("/api/session", signed, (req, res) => res.json(req.user));
  app.post("/api/admin/logout", (req, res) => {
    sessions.delete(token(req));
    res.clearCookie("move").json({ ok: true });
  });
  const loginLimit = limit(30),
    adminLimit = limit(8);
  app.post(
    "/api/login",
    (req, res, next) =>
      ((normalize(req.body.username) || "admin") === "admin"
        ? adminLimit
        : loginLimit)(req, res, next),
    async (req, res) => {
      const username = normalize(req.body.username) || "admin",
        pass = req.body.password;
      const deny = () => {
        count(db, "failedLogin");
        return res
          .status(401)
          .json({ error: "Incorrect username or password." });
      };
      if (typeof pass !== "string" || !pass || pass.length > 10000)
        return deny();
      if (username === "admin") {
        const password = process.env.ADMIN_PASSWORD;
        if (
          !password ||
          password.length < 16 ||
          !timingSafeEqual(hash(password), hash(pass))
        )
          return deny();
        return session(res, req, "admin");
      }
      const user = find.get(username);
      const [salt, expected] = user?.password?.split(":") || ["missing", ""];
      const actual = await derive(pass, salt, 32);
      if (
        !expected ||
        user.archived ||
        user.disabled ||
        !timingSafeEqual(actual, Buffer.from(expected, "hex")) ||
        find.get(username)?.password !== user.password
      )
        return deny();
      session(res, req, user.id);
    },
  );
  app.post("/api/activate", loginLimit, async (req, res) => {
    const { invite, password } = req.body;
    const user = find.get(normalize(req.body.username));
    const invalid = () =>
      res.status(400).json({
        error:
          "Invalid or expired invitation. Ask the coordinator for a new link.",
      });
    if (
      !user?.invite ||
      user.archived ||
      user.disabled ||
      user.expires < Date.now() ||
      typeof invite !== "string" ||
      !timingSafeEqual(hash(invite), Buffer.from(user.invite, "hex"))
    )
      return invalid();
    if (
      typeof password !== "string" ||
      password.trim().length < 12 ||
      password.length > 256
    )
      return res
        .status(400)
        .json({ error: "Choose a password of 12 to 256 characters." });
    const salt = randomUUID(),
      derived = await derive(password, salt, 32);
    const changed = db
      .prepare(
        "UPDATE planners SET password=?,invite=NULL,expires=NULL WHERE id=? AND invite=? AND expires>? AND archived=0 AND disabled=0",
      )
      .run(
        salt + ":" + derived.toString("hex"),
        user.id,
        user.invite,
        Date.now(),
      );
    if (!changed.changes) return invalid();
    session(res, req, user.id);
  });
  app.get("/api/admin/accounts", authenticated, (req, res) =>
    res.json(
      db
        .prepare(
          "SELECT id,username,avatar,displayName,publisher,archived,disabled,expires,password IS NOT NULL AS active FROM planners ORDER BY username",
        )
        .all(),
    ),
  );
  app.post("/api/admin/accounts", authenticated, (req, res) => {
    const { action, id, enabled } = req.body;
    const username = normalize(req.body.username);
    const invite = randomBytes(32).toString("hex"),
      expires = Date.now() + 7 * 86400000;
    if (action === "create") {
      if (!/^[a-z0-9][a-z0-9._-]{1,39}$/.test(username) || username === "admin")
        return res.status(400).json({
          error:
            "Choose 2–40 letters, numbers, dots, underscores or hyphens. Start with a letter or number. Admin is reserved.",
        });
      if (find.get(username))
        return res.status(409).json({ error: "That username is taken." });
      db.prepare(
        "INSERT INTO planners(id,username,invite,expires,publisher) VALUES(?,?,?,?,?)",
      ).run(
        randomUUID(),
        username,
        hash(invite).toString("hex"),
        expires,
        +(enabled === true),
      );
      return res.json({ username, invite });
    }
    const user =
      typeof id === "string" &&
      db.prepare("SELECT username,archived FROM planners WHERE id=?").get(id);
    if (!user) return res.status(404).json({ error: "Account unavailable." });
    if (action === "archive" || action === "restore") {
      db.prepare("UPDATE planners SET archived=? WHERE id=?").run(
        +(action === "archive"),
        id,
      );
    } else if (user.archived)
      return res.status(409).json({ error: "Restore this account first." });
    else if (action === "reset") {
      db.prepare(
        "UPDATE planners SET password=NULL,invite=?,expires=? WHERE id=?",
      ).run(hash(invite).toString("hex"), expires, id);
    } else if (
      ["publisher", "disabled"].includes(action) &&
      typeof enabled === "boolean"
    ) {
      db.prepare("UPDATE planners SET " + action + "=? WHERE id=?").run(
        +enabled,
        id,
      );
    } else return res.sendStatus(400);
    if (action === "archive" || action === "reset" || action === "disabled")
      for (const [key, s] of sessions) if (s.id === id) sessions.delete(key);
    res.json(
      action === "reset" ? { username: user.username, invite } : { ok: true },
    );
  });
  return { signed, authenticated };
}
