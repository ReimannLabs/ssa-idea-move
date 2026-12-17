import React, { useState, useEffect, useRef } from "react";
import { Fa } from "./Icons.jsx";

const randomId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
const events = new EventTarget();
export function upload(path, body) {
  const files = [...body.values()].filter((v) => v instanceof File);
  const id = randomId();
  const total = files.reduce((n, f) => n + f.size, 0);
  const offsets = files.map((_, i) =>
    files.slice(0, i).reduce((n, f) => n + f.size, 0),
  );
  return new Promise((resolve, reject) => {
    const req = new XMLHttpRequest();
    req.open("POST", "/api/" + path);
    req.setRequestHeader("X-Move", "1");
    req.setRequestHeader("X-Transfer", id);
    req.responseType = "json";
    let poll,
      done = false;
    const send = (pct, stages = [], end = "") => {
      if (!done)
        events.dispatchEvent(
          new CustomEvent("change", {
            detail: {
              id,
              rows: files.map((f, i) => ({
                name: f.name,
                pct:
                  pct === 100
                    ? 100
                    : Math.min(
                        100,
                        Math.max(
                          0,
                          Math.floor(
                            (pct * total - offsets[i] * 100) / (f.size || 1),
                          ),
                        ),
                      ),
                phase:
                  end ||
                  stages[i] ||
                  (pct === 100 ? "Processing" : "Uploading"),
              })),
            },
          }),
        );
    };
    req.upload.onprogress = (e) => {
      if (e.lengthComputable) send(Math.floor((100 * e.loaded) / e.total));
    };
    req.upload.onload = () => {
      if (done) return;
      send(100);
      poll = setInterval(async () => {
        try {
          send(100, await (await fetch("/api/admin/transfer/" + id)).json());
        } catch {}
      }, 125);
    };
    req.onloadend = () => {
      clearInterval(poll);
      const ok = req.status >= 200 && req.status < 300;
      send(ok ? 100 : 0, [], ok ? "Saved" : "Upload failed");
      done = true;
      setTimeout(
        () =>
          events.dispatchEvent(
            new CustomEvent("change", { detail: { id, rows: [] } }),
          ),
        3500,
      );
      if (ok) resolve(req.response);
      else reject(Error(req.response?.error || "Upload failed."));
    };
    send(0);
    req.send(body);
  });
}
export function Toasts() {
  const [jobs, set] = useState({});
  useEffect(() => {
    function on({ detail: { id, rows } }) {
      set((prev) => {
        const next = { ...prev };
        if (rows.length) next[id] = rows;
        else delete next[id];
        return next;
      });
    }
    events.addEventListener("change", on);
    return () => events.removeEventListener("change", on);
  }, []);
  return (
    <div className="toasts" role="status">
      {Object.entries(jobs).flatMap(([id, rows]) =>
        rows.map(({ name, pct, phase }, i) => (
          <div key={id + i}>
            <strong>{name}</strong>
            <small>
              {phase} {phase === "Uploading" ? pct + "%" : ""}
            </small>
            <progress
              max="100"
              value={
                phase === "Uploading" || phase === "Saved" ? pct : undefined
              }
            />
          </div>
        )),
      )}
    </div>
  );
}
export function Picture({ title, value, onChange, square = false }) {
  const [photo, set] = useState(null),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const original = useRef(),
    canvas = useRef(),
    dialog = useRef();
  const [crop, adjust] = useState({ Zoom: 1, Horizontal: 50, Vertical: 50 });
  useEffect(() => {
    if (!photo) return;
    if (!dialog.current.open) dialog.current.showModal();
    const size = Math.min(photo.width, photo.height) / crop.Zoom;
    canvas.current
      .getContext("2d")
      .drawImage(
        photo,
        ((photo.width - size) * crop.Horizontal) / 100,
        ((photo.height - size) * crop.Vertical) / 100,
        size,
        size,
        0,
        0,
        960,
        960,
      );
  }, [photo, crop]);
  useEffect(() => () => photo?.close(), [photo]);
  async function save(file) {
    wait(true);
    warn("");
    try {
      const f = new FormData();
      f.append("file", file, file.name || "Crop.png");
      if (square) f.append("square", JSON.stringify(crop));
      onChange((await upload("admin/media", f)).id);
      set(null);
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="picture">
      <label>
        {title}
        <input
          disabled={busy}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            const file = e.target.files[0];
            e.target.value = "";
            if (!file) return;
            if (file.size > 25000000)
              return warn("Choose an image under 25 MB.");
            if (!square) return save(file);
            try {
              warn("");
              adjust({ Zoom: 1, Horizontal: 50, Vertical: 50 });
              original.current = file;
              set(await createImageBitmap(file));
            } catch {
              warn("Could not open image.");
            }
          }}
        />
      </label>
      {value && (
        <div className="row">
          <img src={"/api/admin/media/" + value} alt={title} />
          <button
            type="button"
            className="outline"
            onClick={() => onChange("")}
          >
            Remove image
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {busy && (
        <input
          className="pending"
          required
          value=""
          onChange={() => {}}
          aria-label="Image upload in progress"
        />
      )}
      {photo && (
        <dialog ref={dialog} onCancel={() => set(null)}>
          <h3>Square crop</h3>
          <canvas width="960" height="960" ref={canvas} />
          {Object.entries(crop).map(([key, v]) => (
            <label key={key}>
              {key}
              <input
                type="range"
                value={v}
                min={key === "Zoom" ? 1 : 0}
                max={key === "Zoom" ? 4 : 100}
                step=".01"
                onChange={(e) => adjust({ ...crop, [key]: +e.target.value })}
              />
            </label>
          ))}
          <div className="row">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                set(null);
                save(original.current);
              }}
            >
              Use crop
            </button>
            <button
              className="outline"
              type="button"
              disabled={busy}
              onClick={() => set(null)}
            >
              Cancel
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
export const defaults = [
  ["Destination", "District high school"],
  ["New space", "5 classrooms"],
  ["Students", "About 56"],
  ["Advisors", "3"],
];
export function Site({ site = {}, save, busy }) {
  const [facts, set] = useState(site.facts || defaults),
    [avatar, image] = useState(site.avatar);
  return (
    <form
      className="page"
      onSubmit={(e) => {
        e.preventDefault();
        save({
          kind: "site",
          title: "Site settings",
          name: e.currentTarget.elements.author.value,
          avatar,
          facts,
        });
      }}
    >
      <h2>Author profile</h2>
      <label>
        Display name
        <input name="author" defaultValue={site.name} maxLength={100} />
      </label>
      <Picture title="Profile picture" value={avatar} onChange={image} square />
      <h2>Move at a glance</h2>
      {facts.map((row, i) => (
        <div className="factEdit" key={i}>
          {row.map((v, j) => (
            <input
              key={j}
              aria-label={(j ? "Value " : "Label ") + (i + 1)}
              required
              maxLength={100}
              value={v}
              onChange={(e) =>
                set(
                  facts.map((a, k) =>
                    k === i
                      ? a.map((x, l) => (l === j ? e.target.value : x))
                      : a,
                  ),
                )
              }
            />
          ))}
          <button
            type="button"
            className="outline"
            aria-label={"Remove fact " + (i + 1)}
            onClick={() => set(facts.filter((_, k) => k !== i))}
          >
            <Fa name="trash" />
          </button>
        </div>
      ))}
      <div className="row">
        <button disabled={busy}>Save settings</button>
        <button
          type="button"
          className="outline"
          disabled={facts.length >= 16}
          onClick={() => set([...facts, ["", ""]])}
        >
          Add fact
        </button>
      </div>
    </form>
  );
}
export function Author({ site }) {
  if (!site?.name && !site?.avatar) return null;
  return (
    <span className="author">
      {site.avatar && <img src={"/api/media/" + site.avatar} alt="" />}
      {site.name}
    </span>
  );
}
export function Grid({ blocks, preview = false }) {
  return (
    <div className="blockGrid">
      {blocks.map(({ type, width, text, href, image }, i) => (
        <div className={"span" + width} key={i}>
          {type === "Heading" ? (
            <h2>{text}</h2>
          ) : type === "Image" ? (
            image && (
              <img
                src={(preview ? "/api/admin/media/" : "/api/media/") + image}
                alt={text}
              />
            )
          ) : type === "Button" ? (
            <a
              className="btn"
              href={
                /^(https?:\/\/|\/(?![\/\\]))/i.test(href) ? href : undefined
              }
            >
              {text}
            </a>
          ) : type === "Divider" ? (
            <hr />
          ) : (
            <p className="copy">{text}</p>
          )}
        </div>
      ))}
    </div>
  );
}
export function PageBuilder({ item }) {
  const [blocks, set] = useState(item.blocks || []),
    [preview, toggle] = useState(false);
  function move(i, j) {
    if (i < 0 || i >= blocks.length || j < 0 || j >= blocks.length) return;
    const a = blocks.slice();
    a.splice(j, 0, ...a.splice(i, 1));
    set(a);
  }
  function patch(id, x) {
    set((prev) => prev.map((b) => (b.id === id ? { ...b, ...x } : b)));
  }
  return (
    <>
      <input type="hidden" name="blocks" value={JSON.stringify(blocks)} />
      <div className="row">
        {["header", "footer"].map((t) => (
          <label key={t}>
            <input type="checkbox" name={t} defaultChecked={item[t]} /> Show in{" "}
            {t}
          </label>
        ))}
      </div>
      <div className="blockTools">
        {["Heading", "Text", "Image", "Button", "Divider"].map((type) => (
          <button
            type="button"
            key={type}
            className="outline"
            onClick={() => {
              toggle(false);
              set([
                ...blocks,
                { type, width: 4, text: "", href: "", id: randomId() },
              ]);
            }}
          >
            + {type}
          </button>
        ))}
        <button type="button" onClick={() => toggle(!preview)}>
          {preview ? "Edit blocks" : "Preview"}
        </button>
      </div>
      {preview ? (
        <Grid blocks={blocks} preview />
      ) : (
        <div className="blockGrid">
          {blocks.map((b, i) => (
            <div
              className={"piece span" + b.width}
              key={b.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const src = e.dataTransfer.getData("application/x-block");
                if (src) move(+src, i);
              }}
            >
              <div className="blockTools">
                <b
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData("application/x-block", String(i))
                  }
                >
                  <Fa name="grip-vertical" /> {b.type}
                </b>
                {[-1, 1].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={n < 0 ? "Move earlier" : "Move later"}
                    className="outline"
                    disabled={!blocks[i + n]}
                    onClick={() => move(i, i + n)}
                  >
                    <Fa name={n < 0 ? "arrow-left" : "arrow-right"} />
                  </button>
                ))}
                <button
                  type="button"
                  aria-label="Remove block"
                  className="outline"
                  onClick={() => set(blocks.filter((x) => x !== b))}
                >
                  <Fa name="trash" />
                </button>
              </div>
              <label>
                Width
                <select
                  value={b.width}
                  onChange={(e) => patch(b.id, { width: +e.target.value })}
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option value={n} key={n}>
                      {n * 25}%
                    </option>
                  ))}
                </select>
              </label>
              {b.type === "Image" && (
                <Picture
                  title="Block image"
                  value={b.image}
                  onChange={(image) => patch(b.id, { image })}
                />
              )}
              {b.type !== "Divider" && (
                <label>
                  {b.type === "Image" ? "Alt text" : b.type}
                  <textarea
                    rows={b.type === "Text" ? 4 : 1}
                    value={b.text}
                    maxLength={5000}
                    onChange={(e) => patch(b.id, { text: e.target.value })}
                  />
                </label>
              )}
              {b.type === "Button" && (
                <label>
                  Link
                  <input
                    value={b.href}
                    required
                    onChange={(e) => patch(b.id, { href: e.target.value })}
                  />
                </label>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
