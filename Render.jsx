import React, { useEffect, useRef, useState } from "react";
import { Fa } from "./Icons.jsx";

import { inRoom } from "./placement.js";
const angles = {
  "Front left": [315, 42],
  "Front right": [45, 42],
  "Back left": [225, 42],
  "Back right": [135, 42],
  Overhead: [0, 90],
};
const endpoint = "/api/admin/renders";
const publicURL = (id) => location.origin + "/renders/" + id;
function LinkActions({ id, remove }) {
  const [message, notify] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(publicURL(id));
      notify("Copied");
    } catch {
      notify("Select the link to copy it.");
    }
  }
  return (
    <div className="renderLinks">
      <a href={publicURL(id)} target="_blank" rel="noreferrer">
        Open image <Fa name="arrow-up-right-from-square" size={12} />
      </a>
      <button onClick={copy}>
        <Fa name="copy" /> Copy link
      </button>
      {remove && <button onClick={remove}>Delete</button>}
      {message && <small role="status">{message}</small>}
      {message.startsWith("Select") && (
        <input
          aria-label="Public link"
          readOnly
          value={publicURL(id)}
          onFocus={(e) => e.target.select()}
        />
      )}
    </div>
  );
}
function SharedImages({ back }) {
  const [rows, setRows] = useState(null),
    [error, warn] = useState("");
  useEffect(() => {
    fetch(endpoint)
      .then((res) => {
        if (!res.ok) throw Error();
        return res.json();
      })
      .then(setRows)
      .catch(() => warn("Could not load your shared images."));
  }, []);
  async function remove(id) {
    if (
      !confirm(
        "Delete this public image? Its link will permanently show a deletion notice.",
      )
    )
      return;
    try {
      const res = await fetch(endpoint + "/" + id, {
        method: "DELETE",
        headers: { "X-Move": "1" },
      });
      if (!res.ok && res.status !== 404) throw Error();
      setRows((old) => old.filter((row) => row.id !== id));
      warn("");
    } catch {
      warn("Could not delete the image. Try again.");
    }
  }
  return (
    <div className="sharedImages">
      <button onClick={back}>
        <Fa name="arrow-left" /> Back to render
      </button>
      {error && <p role="alert">{error}</p>}
      {!rows && !error && <p role="status">Loading images…</p>}
      {rows?.length === 0 && <p>You haven’t shared any renders yet.</p>}
      {rows?.map(({ id, created }) => (
        <article key={id}>
          <img
            loading="lazy"
            src={publicURL(id) + "/image"}
            alt="Floorplan render"
          />
          <div>
            <time dateTime={new Date(created).toISOString()}>
              {new Date(created).toLocaleString()}
            </time>
            <LinkActions id={id} remove={() => remove(id)} />
          </div>
        </article>
      ))}
    </div>
  );
}
export function plannerEvent(event, seconds) {
  fetch("/api/planner-activity", {
    headers: { "X-Move": "1", "Content-Type": "application/json" },
    keepalive: true,
    method: "POST",
    body: JSON.stringify({ event, seconds }),
  }).catch(() => {});
}
export function Render({ data, plan, active, close, canPublish }) {
  const [manage, showList] = useState(false),
    [shared, published] = useState(null);

  const dialog = useRef(),
    host = useRef(),
    view = useRef();
  const [room, choose] = useState(active || ""),
    [width, size] = useState(1920);
  const [materials, finish] = useState(
    data.experimental
      ? { wall: "custom", floor: "custom" }
      : { wall: "block", floor: "terrazzo" },
  );
  const [settings, set] = useState({
    yaw: 45,
    tilt: 42,
    cutaway: !!active,
    background: "#f2f5f4",
    shadows: true,
  });
  const [status, report] = useState("Loading preview…"),
    [busy, work] = useState(false),
    [error, warn] = useState("");
  const patch = (change) => set((old) => ({ ...old, ...change }));
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  useEffect(() => {
    let closed = false;
    const failed = () => {
      if (!closed)
        report(
          "WebGL 2 unavailable. Enable hardware acceleration in your browser and reopen Render.",
        );
    };
    report("Loading preview…");
    warn("");
    import("./model.js")
      .then(async ({ mount }) => {
        if (closed) return;
        const selected = data.rooms.find((r) => r[0] === room);
        const scene = mount(
          host.current,
          selected
            ? {
                ...data,
                hall: null,
                rooms: [selected],
                segments: data.segments.filter((s) => s.room === room),
              }
            : data,
          failed,
          null,
          true,
          true,
        );
        view.current = scene;
        scene.furnish({
          colors: plan.colors,
          objects: selected
            ? plan.objects.filter((o) => inRoom(o, selected[3]))
            : plan.objects,
        });
        const images = await scene.images();
        if (!closed) report((old) => (old === "Loading preview…" ? "" : old));
        if (!closed && images.includes(false))
          warn("Some TV images could not load. Those screens will be blank.");
      })
      .catch(failed);
    return () => {
      closed = true;
      view.current?.dispose();
      view.current = null;
    };
  }, [room, data, plan.objects, plan.colors]);
  const [changing, change] = useState(false);
  useEffect(() => {
    if (status || !view.current) return;
    let cancel = false;
    const scene = view.current;
    change(true);
    scene.applyFinishes(512, materials).then((ok) => {
      if (cancel) return;
      if (!ok) warn("Some preview textures couldn’t load.");
      change(false);
    });
    return () => {
      cancel = true;
    };
  }, [materials, status, room]);
  useEffect(() => {
    if (changing || status || !view.current) return;
    const id = requestAnimationFrame(() => {
      try {
        view.current?.frame(settings);
      } catch {
        report("Preview failed. Reopen Render to retry.");
      }
    });
    return () => cancelAnimationFrame(id);
  }, [settings, status, room, changing, materials]);
  async function download(share = false) {
    if (
      share &&
      !confirm(
        "Publish this image and your username? Anyone with the link can view it, including any images visible on screens.",
      )
    )
      return;
    const start = performance.now();
    const log = (event) =>
      !data.experimental &&
      plannerEvent(event, (performance.now() - start) / 1000);
    work(share ? "share" : "download");
    published(null);
    warn("");
    const scene = view.current;
    try {
      if (!(await scene.applyFinishes(4096, materials))) throw Error();
      if (scene !== view.current) return;
      scene.frame(settings);
      const blob = await scene.png(width);
      if (scene !== view.current) return;
      if (share) {
        try {
          const res = await fetch(endpoint, {
            method: "POST",
            headers: { "X-Move": "1", "Content-Type": "image/png" },
            body: blob,
          });
          if (!res.ok) throw Error();
          published((await res.json()).id);
        } catch {
          log("renderError");
          warn(
            "Could not share this render. Check your connection and publishing permission.",
          );
        }
        return;
      }
      const a = document.createElement("a");
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download =
        [
          plan.name,
          room ? "Room " + room : "Whole space",
          settings.yaw + "-" + settings.tilt,
          width + "px",
        ]
          .join(" - ")
          .replace(/[^a-zA-Z0-9 ._-]/g, "_") + ".png";
      a.click();
      log("download");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      log("renderError");
      warn("Couldn’t render this image. Try a lower resolution.");
    } finally {
      if (scene === view.current) {
        await scene.applyFinishes(512, materials);
        if (scene === view.current) scene.frame(settings);
      }
      work(false);
    }
  }
  return (
    <dialog
      className="renderDialog"
      ref={dialog}
      aria-labelledby="renderTitle"
      onClose={close}
    >
      <div className="renderHeading">
        <h2 id="renderTitle">{manage ? "Shared images" : "Render image"}</h2>
        <button
          aria-label="Close render"
          onClick={() => dialog.current.close()}
        >
          <Fa name="xmark" />
        </button>
      </div>
      {manage && <SharedImages back={() => showList(false)} />}
      <div hidden={manage}>
        <div className="renderBody">
          <div>
            <div className="renderPreview">
              <div ref={host} />
              {status && <span role="status">{status}</span>}
            </div>
            <small>
              800 × 450 preview · High-resolution textures on export
            </small>
            <fieldset className="renderFinishes" disabled={busy}>
              <label>
                Wall finish
                <select
                  value={materials.wall}
                  onChange={(e) =>
                    finish({ ...materials, wall: e.target.value })
                  }
                >
                  {data.experimental && (
                    <option value="custom">Room finishes</option>
                  )}
                  <option value="block">Painted cinderblock</option>
                  <option value="plaster">Fine plaster</option>
                  <option value="">Smooth paint</option>
                </select>
              </label>
              <label>
                Floor finish
                <select
                  value={materials.floor}
                  onChange={(e) =>
                    finish({ ...materials, floor: e.target.value })
                  }
                >
                  {data.experimental && (
                    <option value="custom">Room finishes</option>
                  )}
                  <option value="terrazzo">Terrazzo tile</option>
                  <option value="carpet">Gray carpet tile</option>
                  <option value="planks">Oak laminate</option>
                  <option value="">Original solid color</option>
                </select>
              </label>
            </fieldset>
            {error && <p role="alert">{error}</p>}
          </div>
          <fieldset disabled={busy}>
            <label>
              Space
              <select
                value={room}
                onChange={(e) => {
                  choose(e.target.value);
                  patch({ cutaway: !!e.target.value });
                }}
              >
                <option value="">Whole space</option>
                {data.rooms.map(([id]) => (
                  <option key={id} value={id}>
                    {data.styles?.[id]?.name || "Room " + id}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Camera angle
              <select
                value={
                  Object.keys(angles).find(
                    (k) =>
                      angles[k][0] === settings.yaw &&
                      angles[k][1] === settings.tilt,
                  ) || ""
                }
                onChange={(e) => {
                  const [yaw, tilt] = angles[e.target.value];
                  patch({ yaw, tilt });
                }}
              >
                {Object.keys(angles).map((k) => (
                  <option key={k}>{k}</option>
                ))}
                <option disabled value="">
                  Custom
                </option>
              </select>
            </label>
            {["yaw", "tilt"].map((k) => (
              <label key={k}>
                {k === "yaw" ? "Rotation" : "Elevation"} · {settings[k]}°
                <input
                  type="range"
                  min={k === "yaw" ? 0 : 10}
                  max={k === "yaw" ? 359 : 90}
                  value={settings[k]}
                  onChange={(e) => patch({ [k]: +e.target.value })}
                />
              </label>
            ))}
            <label>
              Resolution
              <select value={width} onChange={(e) => size(+e.target.value)}>
                {[1280, 1920, 3840].map((w) => (
                  <option key={w} value={w}>
                    {w} × {(w * 9) / 16}
                    {w === 3840 ? " · 4K" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Background
              <select
                value={settings.background}
                onChange={(e) => patch({ background: e.target.value })}
              >
                <option value="#f2f5f4">Mist</option>
                <option value="#ffffff">White</option>
                <option value="">Transparent</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={settings.cutaway}
                disabled={settings.tilt === 90}
                onChange={(e) => patch({ cutaway: e.target.checked })}
              />
              Hide near walls
            </label>
            <label>
              <input
                type="checkbox"
                checked={settings.shadows}
                onChange={(e) => patch({ shadows: e.target.checked })}
              />
              Shadows
            </label>
          </fieldset>
        </div>
        <div className="renderActions">
          {shared && <LinkActions key={shared} id={shared} />}
          <button
            className="primary"
            disabled={!!status || busy || changing}
            onClick={() => download()}
          >
            <Fa name="download" />
            {busy === "download" ? "Rendering…" : "Download PNG"}
          </button>
          <button
            title={
              canPublish
                ? "Create a public link"
                : "Public publishing permission required"
            }
            disabled={!canPublish || !!status || busy || changing}
            onClick={() => download(true)}
          >
            <Fa name="link" />
            {busy === "share" ? "Sharing…" : "Share image link"}
          </button>
          <button
            disabled={!!busy}
            aria-label="Manage shared images"
            title="Manage shared images"
            onClick={() => {
              published(null);
              showList(true);
            }}
          >
            <Fa name="bars" />
          </button>
        </div>
      </div>
    </dialog>
  );
}
