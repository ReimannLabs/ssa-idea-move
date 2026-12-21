import { deflateSync } from "node:zlib";
// Called behind the coordinator guard. No layout bodies or answers leave this endpoint.
export function inventory(app, db, list) {
  if (
    !db
      .prepare("PRAGMA table_info(media)")
      .all()
      .some((c) => c.name === "filename")
  )
    db.exec("ALTER TABLE media ADD COLUMN filename TEXT");
  app.get("/api/admin/site-files", (req, res) => {
    const rows = new Map();
    for (const m of db
      .prepare(
        "SELECT m.id,m.filename,m.created,length(m.bytes) size,coalesce(p.username,'Coordinator') owner FROM media m LEFT JOIN planners p ON p.id=m.owner ORDER BY m.created DESC",
      )
      .iterate()) {
      rows.set(m.id, {
        ...m,
        title: m.filename || "Image " + m.id.slice(0, 8) + ".webp",
        url: "/api/admin/site-image/" + m.id,
        locations: [],
      });
    }
    function add(id, location) {
      if (id && rows.has(id)) rows.get(id).locations.push(location);
    }
    for (const profile of db
      .prepare("SELECT username,avatar FROM planners WHERE avatar IS NOT NULL")
      .iterate())
      add(profile.avatar, "Profiles / " + profile.username);
    for (const item of list(
      "kind IN ('site','form','page','project','document')",
    )) {
      item.heroPhotos?.forEach((id) => add(id, "Site settings / Homepage"));
      item.loginPhotos?.forEach((id) => add(id, "Site settings / Sign in"));
      add(item.avatar, "Site settings / Author profile");
      add(item.banner, "Surveys / " + item.title + " / Cover");
      item.questions?.forEach((q, i) => {
        const path = "Surveys / " + item.title + " / Question " + (i + 1);
        add(q.heading, path + " heading");
        q.choiceMedia?.forEach((m) => add(m.image, path + " / " + m.label));
        add(q.image, path + " image");
      });
      item.blocks?.forEach((block, i) =>
        add(block.image, "Pages / " + item.title + " / Block " + (i + 1)),
      );
      if (item.kind === "document")
        for (const [, id] of JSON.stringify(item.content).matchAll(
          /\/api\/admin\/media\/([a-f0-9-]{36})/g,
        ))
          add(id, "Documents / " + item.title);
      for (const board of item.boards || [])
        for (const photo of board.photos) {
          rows.set(photo.id, {
            id: photo.id,
            title:
              (photo.caption || "Gallery " + photo.id.slice(0, 8)) + ".webp",
            url: "/api/admin/photo/" + photo.id,
            locations: ["Projects / " + item.title + " / " + board.name],
            owner: "Coordinator",
          });
        }
    }
    for (const row of db
      .prepare(
        `SELECT img.image,img.device, coalesce(n.title,d.name) project,d.version,img.idx AS key FROM designs d LEFT JOIN space_names n ON n.file=d.file JOIN design_images img ON img.design=d.id ORDER BY d.created DESC`,
      )
      .iterate()) {
      add(
        row.image,
        "Floorplans / " +
          row.project +
          " / v" +
          row.version +
          " / " +
          row.device +
          " (item " +
          (row.key + 1) +
          ")",
      );
    }
    for (const file of rows.values()) {
      file.locations = [...new Set(file.locations)];
      if (!file.locations.length) file.locations.push("Unattached");
    }
    const layout = db.prepare("SELECT plan FROM layout WHERE id=1").get();
    if (layout) {
      const { rooms, hall } = JSON.parse(layout.plan);
      rows.set("layout", {
        id: "layout",
        title: "Building.layout",
        url: "/api/admin/site-layout",
        locations: ["Floorplans / Imported building plan"],
        owner: "Coordinator",
        polygons: [hall, ...rooms.map((r) => r[3])],
      });
    }
    res.json([...rows.values()]);
  });
  app.get("/api/admin/site-layout", (req, res) => {
    const layout = db.prepare("SELECT plan FROM layout WHERE id=1").get();
    if (!layout) return res.sendStatus(404);
    res
      .attachment("Building.layout")
      .send(deflateSync(layout.plan).toString("base64url"));
  });
  app.get("/api/admin/site-image/:id", (req, res) => {
    const row = db
      .prepare("SELECT bytes FROM media WHERE id=?")
      .get(req.params.id);
    if (!row) return res.sendStatus(404);
    res.type("image/webp").send(Buffer.from(row.bytes));
  });
}
