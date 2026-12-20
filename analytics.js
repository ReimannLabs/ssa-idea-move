import { createHash } from "node:crypto";
import { catalog, extras, inventory, seatTotals } from "./furniture.js";
import { stock, additionalCosts } from "./owned.js";
import { inRoom } from "./placement.js";

const DAY = 86400000;
const date = (offset = 0) =>
  new Date(Date.now() - offset * DAY).toISOString().slice(0, 10);
const digest = (value) => createHash("sha256").update(value).digest("hex");

export function setupAnalytics(db) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS analytics_start(id INTEGER PRIMARY KEY,started INTEGER);
 CREATE TABLE IF NOT EXISTS activity(day TEXT,kind TEXT,label TEXT,n INTEGER,value REAL,PRIMARY KEY(day,kind,label));
 CREATE TABLE IF NOT EXISTS audiences(day TEXT,browser TEXT,session TEXT,seen INTEGER,seconds REAL,PRIMARY KEY(day,browser,session));
 CREATE TABLE IF NOT EXISTS member_days(day TEXT,owner TEXT,login INTEGER,editing REAL DEFAULT 0,PRIMARY KEY(day,owner));`);
  db.prepare("INSERT OR IGNORE INTO analytics_start VALUES(1,?)").run(
    Date.now(),
  );
}
export function pruneAnalytics(db) {
  for (const table of ["activity", "audiences", "member_days"])
    db.prepare("DELETE FROM " + table + " WHERE day<?").run(date(29));
}
export function count(db, kind, label = "", value = 0) {
  db.prepare(
    "INSERT INTO activity VALUES(?,?,?,1,?) ON CONFLICT(day,kind,label) DO UPDATE SET n=n+1,value=value+excluded.value",
  ).run(date(), kind, label, value);
}
export function memberDay(db, id, login = false, editing = 0) {
  db.prepare(
    "INSERT INTO member_days VALUES(?,?,?,?) ON CONFLICT(day,owner) DO UPDATE SET login=coalesce(excluded.login,login),editing=editing+excluded.editing",
  ).run(date(), id, login ? Date.now() : null, editing);
}
const routes = {
  admin: "Dashboard",
  updates: "Updates",
  surveys: "Surveys",
  survey: "Survey",
  page: "Custom page",
  projects: "Projects",
  designs: "Proposals",
  document: "Document",
  documents: "Documents",
  feedback: "Feedback",
  terms: "Terms",
  privacy: "Privacy",
  home: "Home",
};
export function traffic(db, body) {
  const { page, visitor, session, view, seconds, previous } = body;
  // No browser key is stored with a page, account, source or survey.
  if (
    [visitor, session].every(
      (s) => typeof s === "string" && /^[0-9a-f]{32}$/.test(s),
    )
  )
    db.prepare(
      "INSERT INTO audiences VALUES(?,?,?,?,?) ON CONFLICT(day,browser,session) DO UPDATE SET seen=excluded.seen,seconds=seconds+excluded.seconds",
    ).run(date(), digest(visitor), digest(session), Date.now(), seconds);
  if (view !== true) return;
  for (const [key, values] of Object.entries({
    device: ["Phone", "Tablet", "Desktop"],
    browser: ["Safari", "Firefox", "Chrome", "Edge", "Other"],
    source: ["QR code", "Search", "Social", "Referral", "Direct", "Internal"],
  })) {
    if (values.includes(body[key])) count(db, key, body[key]);
  }
  const now = new Date();
  count(db, "hour", now.getUTCDay() + "-" + now.getUTCHours());
  const target = page.split("/")[1] || "home";
  if (
    typeof previous === "string" &&
    Object.hasOwn(routes, previous) &&
    Object.hasOwn(routes, target)
  )
    count(db, "path", routes[previous] + " → " + routes[target]);
}
export function edits(db, before, after, rooms) {
  for (const [room, , , polygon] of rooms) {
    const subset = (plan) =>
      JSON.stringify([
        plan.objects.filter((o) => inRoom(o, polygon)),
        Object.entries(plan.colors).filter(
          ([key]) => key.split("-")[0] === room,
        ),
      ]);
    if (subset(before) !== subset(after)) count(db, "room", room);
  }
}
export function plannerTelemetry(app, db, signed, limit) {
  app.post("/api/planner-activity", signed, limit(300), (req, res) => {
    const { event, seconds } = req.body || {};
    if (!Number.isFinite(seconds) || seconds < 0) return res.sendStatus(400);
    if (event === "editing" && seconds <= 60)
      memberDay(db, req.user.id, false, seconds);
    else if (["download", "renderError"].includes(event) && seconds <= 3600)
      count(db, event, "", seconds);
    else return res.sendStatus(400);
    res.sendStatus(204);
  });
}
function proposals(db) {
  const assets = {},
    shortages = {},
    uses = {},
    totals = { student: 0, advisor: 0, flex: 0 };
  let plans = 0,
    adequate = 0,
    over = 0,
    cost = 0;
  // Compare alternatives independently. Autosaves and private drafts are excluded.
  for (const { body } of db
    .prepare(
      "SELECT body FROM designs WHERE id IN (SELECT id FROM (SELECT id,row_number() OVER (PARTITION BY file ORDER BY version DESC) AS rank FROM designs WHERE pending=1 OR published=1) WHERE rank=1)",
    )
    .iterate()) {
    const { objects } = JSON.parse(body),
      { counts } = inventory(objects),
      seats = seatTotals(objects);
    plans++;
    if (seats.student >= 56) adequate++;
    for (const role in totals) totals[role] += seats[role];
    cost += additionalCosts(counts).total;
    let short = false;
    for (const [k, n] of Object.entries(counts)) {
      assets[k] = (assets[k] || 0) + n;
      if (stock[k]) {
        uses[k] = (uses[k] || 0) + Math.min(n, stock[k]);
        if (n > stock[k]) {
          short = true;
          shortages[k] = (shortages[k] || 0) + 1;
        }
      }
    }
    if (short) over++;
  }
  const rank = (map) =>
    Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => [catalog[k]?.[0] || extras[k] || k, n]);
  return {
    plans,
    adequate,
    over,
    cost,
    totals,
    assets: rank(assets),
    shortages: rank(shortages),
    utilization: plans
      ? rank(
          Object.fromEntries(
            Object.keys(stock).map((k) => [
              k,
              Math.round((100 * (uses[k] || 0)) / (plans * stock[k])),
            ]),
          ),
        )
      : [],
  };
}
export function analytics(db) {
  const started = db
    .prepare("SELECT started FROM analytics_start")
    .get().started;
  const events = {};
  for (const row of db
    .prepare(
      "SELECT kind,label,sum(n) n,sum(value) value FROM activity GROUP BY kind,label ORDER BY n DESC",
    )
    .all()) {
    (events[row.kind] ??= []).push([row.label, row.n, row.value]);
  }
  const audience = db
    .prepare(
      `SELECT count(DISTINCT browser) visitors,count(DISTINCT session) sessions,coalesce(sum(seconds),0) seconds,count(DISTINCT CASE WHEN seen>=? THEN browser END) online FROM audiences`,
    )
    .get(Date.now() - 90000);
  audience.returning = db
    .prepare(
      "SELECT count(*) n FROM (SELECT browser FROM audiences GROUP BY browser HAVING count(DISTINCT session)>1)",
    )
    .get().n;
  const accounts = db
    .prepare(
      `SELECT p.username,p.displayName,p.disabled,p.password IS NOT NULL activated,p.publisher,max(m.login) lastLogin,max(m.day) active FROM planners p LEFT JOIN member_days m ON p.id=m.owner GROUP BY p.id ORDER BY active DESC,username`,
    )
    .all();
  const designs = db
    .prepare(
      `SELECT d.owner,count(DISTINCT d.file) projects,count(*) versions,sum(d.shared) shared,sum(d.pending) pending,sum(d.published) published,sum(d.shared=0 AND d.pending=0 AND d.published=0) private,sum(d.created>=?) recent,sum(d.version=1 AND d.created>=?) newProjects,coalesce(p.username,'Coordinator') username FROM designs d LEFT JOIN planners p ON d.owner=p.id GROUP BY d.owner`,
    )
    .all(Date.parse(date(29)), Date.parse(date(29)));
  const summary = {};
  for (const row of designs)
    for (const key of [
      "projects",
      "versions",
      "shared",
      "pending",
      "published",
      "private",
      "recent",
      "newProjects",
    ])
      summary[key] = (summary[key] || 0) + row[key];
  for (const account of accounts) {
    const row = designs.find(
      (d) => d.username === account.username && d.owner !== "admin",
    );
    account.projects = row?.projects || 0;
    account.shared = row?.shared || 0;
    account.private = row?.private || 0;
  }
  const active = [1, 7, 30].map(
    (days) => accounts.filter((a) => a.active >= date(days - 1)).length,
  );
  const editor = db
    .prepare(
      "SELECT count(DISTINCT owner) planners,coalesce(sum(editing),0) seconds FROM member_days WHERE editing>0",
    )
    .get();
  const popular = db
    .prepare(
      `SELECT d.name,d.version,sum(CASE WHEN a.kind='sharedView' THEN a.n ELSE 0 END) views,sum(CASE WHEN a.kind='copy' THEN a.n ELSE 0 END) copies FROM activity a JOIN designs d ON d.id=a.label WHERE a.kind IN ('sharedView','copy') AND d.shared=1 GROUP BY d.id ORDER BY views DESC,copies DESC`,
    )
    .all();
  for (const key of ["sharedView", "copy"])
    events[key] = [["", events[key]?.reduce((s, r) => s + r[1], 0) || 0]];
  return {
    started,
    events,
    audience,
    accounts,
    active,
    summary,
    editor,
    popular,
    proposals: proposals(db),
  };
}
