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
export function Picture({
  title,
  value,
  onChange,
  square = false,
  display = false,
}) {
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
      if (display) f.append("display", "1");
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
  const [heroPhotos, hero] = useState(site.heroPhotos || []),
    [loginPhotos, login] = useState(site.loginPhotos || []);
  const [facts, set] = useState(site.facts || defaults),
    [avatar, image] = useState(site.avatar);
  return (
    <form
      className="page preferences"
      onSubmit={(e) => {
        e.preventDefault();
        save({
          kind: "site",
          title: "Site settings",
          name: e.currentTarget.elements.author.value,
          avatar,
          facts,
          heroPhotos,
          loginPhotos,
        });
      }}
    >
      <div className="prefPanel" tabIndex={-1} id="authorProfile">
        <h2>Author profile</h2>
        <label>
          Display name
          <input name="author" defaultValue={site.name} maxLength={100} />
        </label>
        <Picture
          title="Profile picture"
          value={avatar}
          onChange={image}
          square
        />
      </div>
      <div className="prefPanel" tabIndex={-1} id="slideshows">
        <h2>Slideshow photos</h2>
        <div className="sliderPair">
          <SliderEditor title="Homepage" photos={heroPhotos} set={hero} />
          <SliderEditor title="Sign in" photos={loginPhotos} set={login} />
        </div>
      </div>
      <div className="prefPanel" tabIndex={-1} id="moveFacts">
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
          <button
            type="button"
            className="outline"
            disabled={facts.length >= 16}
            onClick={() => set([...facts, ["", ""]])}
          >
            Add fact
          </button>
        </div>
      </div>
      <button disabled={busy}>Save settings</button>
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
export function Grid({ blocks, preview = false, edit }) {
  return (
    <div className="blockGrid">
      {blocks.map(
        ({ type, width, text, href, image, align, color, background }, i) => (
          <div
            className={
              "span" +
              width +
              (edit ? " canvasBlock" : "") +
              (edit?.index === i ? " chosen" : "")
            }
            key={i}
            style={{ textAlign: align, color, backgroundColor: background }}
            {...edit?.props(i)}
          >
            {edit && !text && !image && type !== "Divider" && (
              <span className="emptyBlock">{type}</span>
            )}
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
        ),
      )}
    </div>
  );
}
export function PageBuilder({ item, submit, busy, cancel, error }) {
  const [blocks, set] = useState(item.blocks || []),
    [preview, toggle] = useState(false),
    [index, select] = useState(0),
    [title, name] = useState(item.title || "");
  const types = ["Heading", "Text", "Image", "Button", "Divider"],
    b = blocks[index];
  function patch(values) {
    set((prev) => prev.map((o) => (o.id === b.id ? { ...o, ...values } : o)));
  }
  function insert(type, i = blocks.length) {
    if (!types.includes(type)) return;
    const next = blocks.slice();
    next.splice(i, 0, { id: randomId(), type, text: "", href: "", width: 4 });
    set(next);
    select(i);
  }
  function move(from, to) {
    if (!blocks[from]) return;
    const next = blocks.slice();
    const [current] = next.splice(from, 1);
    to = Math.min(to, next.length);
    next.splice(to, 0, current);
    set(next);
    select(to);
  }
  function drop(e, i) {
    e.preventDefault();
    e.stopPropagation();
    if (preview) return;
    const value = e.dataTransfer.getData("application/x-layout");
    if (types.includes(value)) insert(value, i);
    else if (/^\d+$/.test(value)) move(+value, i);
  }
  function drag(e, value) {
    e.dataTransfer.setData("application/x-layout", String(value));
  }
  const edit = {
    index,
    props: (i) => ({
      draggable: true,
      tabIndex: 0,
      role: "button",
      "aria-label": "Select " + blocks[i].type + " " + (i + 1),
      onClick: (e) => {
        e.preventDefault();
        select(i);
      },
      onKeyDown: (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          select(i);
        }
      },
      onDragStart: (e) => drag(e, i),
      onDragOver: (e) => e.preventDefault(),
      onDrop: (e) => drop(e, i),
    }),
  };
  return (
    <form
      className={"composer" + (preview ? " preview" : "")}
      onSubmit={submit}
    >
      <input type="hidden" name="blocks" value={JSON.stringify(blocks)} />
      <div className="composeBar">
        <button className="outline" type="button" onClick={cancel}>
          Cancel
        </button>
        <input
          name="title"
          aria-label="Page title"
          placeholder="Page title"
          maxLength={160}
          required
          value={title}
          onChange={(e) => name(e.target.value)}
        />
        <button
          type="button"
          className="outline"
          disabled={busy}
          onClick={() => toggle(!preview)}
        >
          {preview ? "Edit blocks" : "Preview"}
        </button>
        <label>
          <input
            name="published"
            type="checkbox"
            defaultChecked={item.published}
          />{" "}
          Publish
        </label>
        <button disabled={busy}>Save</button>
        {error && <span role="alert">{error}</span>}
      </div>
      <aside className="palette">
        <h3>Elements</h3>
        {types.map((type, i) => (
          <button
            draggable
            onDragStart={(e) => drag(e, type)}
            onClick={() => insert(type)}
            type="button"
            key={type}
            className="outline"
            aria-label={"+ " + type}
          >
            <Fa
              name={
                [
                  "heading",
                  "align-left",
                  "image",
                  "arrow-up-right-from-square",
                  "minus",
                ][i]
              }
            />
            {type}
          </button>
        ))}
        <h3>Navigation</h3>
        {["header", "footer"].map((t) => (
          <label key={t}>
            <input type="checkbox" name={t} defaultChecked={item[t]} /> Show in{" "}
            {t}
          </label>
        ))}
      </aside>
      <div
        className="paperArea"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => drop(e, blocks.length)}
      >
        <div className="custom wrap">
          <h1>{title || "Untitled page"}</h1>
          <Grid blocks={blocks} preview edit={preview ? null : edit} />
          {!preview && <div className="dropZone">Drop an element here</div>}
        </div>
      </div>
      <aside className="piece">
        <h3>Properties</h3>
        {b ? (
          <div key={b.id}>
            <div className="blockTools">
              <strong>{b.type}</strong>
              {[-1, 1].map((n) => (
                <button
                  key={n}
                  type="button"
                  className="outline"
                  disabled={!blocks[index + n]}
                  aria-label={n < 0 ? "Move earlier" : "Move later"}
                  onClick={() => move(index, index + n)}
                >
                  <Fa name={n < 0 ? "arrow-left" : "arrow-right"} />
                </button>
              ))}
              <button
                type="button"
                className="outline"
                aria-label="Remove block"
                onClick={() => {
                  set(blocks.filter((o) => o !== b));
                  select(Math.max(index - 1, 0));
                }}
              >
                <Fa name="trash" />
              </button>
            </div>
            <label>
              Width
              <select
                value={b.width}
                onChange={(e) => patch({ width: +e.target.value })}
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n * 25}%
                  </option>
                ))}
              </select>
            </label>
            {b.type === "Image" && (
              <Picture
                title="Block image"
                value={b.image}
                onChange={(image) => patch({ image })}
              />
            )}
            {b.type !== "Divider" && (
              <label>
                {b.type === "Image" ? "Alt text" : b.type}
                <textarea
                  rows={5}
                  value={b.text}
                  maxLength={5000}
                  onChange={(e) => patch({ text: e.target.value })}
                />
              </label>
            )}
            {b.type === "Button" && (
              <label>
                Link
                <input
                  value={b.href}
                  onChange={(e) => patch({ href: e.target.value })}
                />
              </label>
            )}
            <label>
              Alignment
              <select
                value={b.align || "left"}
                onChange={(e) => patch({ align: e.target.value })}
              >
                {["left", "center", "right"].map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            {["color", "background"].map((k) => (
              <label key={k}>
                {k === "color" ? "Text color" : "Background"}
                <input
                  type="color"
                  value={b[k] || (k === "color" ? "#15382c" : "#ffffff")}
                  onChange={(e) => patch({ [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
        ) : (
          <p>Select an element on the page.</p>
        )}
      </aside>
    </form>
  );
}

export function useLayout(key) {
  const [view, set] = useState(() =>
    localStorage.getItem(key) === "cards" ? "cards" : "list",
  );
  return [
    view,
    <div className="viewSwitch">
      {["list", "cards"].map((mode) => (
        <button
          type="button"
          className="outline"
          key={mode}
          aria-label={key + " " + mode}
          aria-pressed={mode === view}
          onClick={() => {
            set(mode);
            localStorage.setItem(key, mode);
          }}
        >
          <Fa name={mode === "cards" ? "table-cells-large" : "list"} />
          {mode === "cards" ? "Cards" : "List"}
        </button>
      ))}
    </div>,
  ];
}

function SliderEditor({ title, photos, set }) {
  function move(i, d) {
    const next = photos.slice();
    next.splice(i + d, 0, ...next.splice(i, 1));
    set(next);
  }
  return (
    <section className="sliderEdit">
      <h3>{title}</h3>
      {photos.map((id, i) => (
        <div className="row" key={id}>
          <img src={"/api/admin/media/" + id} alt={title + " " + (i + 1)} />
          <button
            type="button"
            className="outline"
            disabled={!i}
            aria-label="Move earlier"
            onClick={() => move(i, -1)}
          >
            ↑
          </button>
          <button
            type="button"
            className="outline"
            disabled={i === photos.length - 1}
            aria-label="Move later"
            onClick={() => move(i, 1)}
          >
            ↓
          </button>
          <button
            type="button"
            className="outline"
            onClick={() => set(photos.filter((x) => x !== id))}
          >
            Remove
          </button>
        </div>
      ))}
      {photos.length < 20 && (
        <Picture
          title={title + " photo"}
          onChange={(id) => set((old) => [...old, id].slice(0, 20))}
        />
      )}
    </section>
  );
}
