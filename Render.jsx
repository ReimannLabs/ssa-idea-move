import React, { useEffect, useRef, useState } from "react";
import { Fa } from "./Icons.jsx";

function inRoom({ x, z }, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [a, b] = points[i],
      [c, d] = points[j];
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a)
      inside = !inside;
  }
  return inside;
}

const angles = {
  "Front left": [315, 42],
  "Front right": [45, 42],
  "Back left": [225, 42],
  "Back right": [135, 42],
  Overhead: [0, 90],
};
export function Render({ data, plan, active, close }) {
  const dialog = useRef(),
    host = useRef(),
    view = useRef();
  const [room, choose] = useState(active || ""),
    [width, size] = useState(1920);
  const [materials, finish] = useState({ wall: "block", floor: "terrazzo" });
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
  async function download() {
    work(true);
    const scene = view.current;
    try {
      if (!(await scene.applyFinishes(4096, materials))) throw Error();
      if (scene !== view.current) return;
      scene.frame(settings);
      const blob = await scene.png(width);
      if (scene !== view.current) return;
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
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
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
        <h2 id="renderTitle">Render image</h2>
        <button
          aria-label="Close render"
          onClick={() => dialog.current.close()}
        >
          <Fa name="xmark" />
        </button>
      </div>
      <div className="renderBody">
        <div>
          <div className="renderPreview">
            <div ref={host} />
            {status && <span role="status">{status}</span>}
          </div>
          <small>800 × 450 preview · High-resolution textures on export</small>
          <fieldset className="renderFinishes" disabled={busy}>
            <label>
              Wall finish
              <select
                value={materials.wall}
                onChange={(e) => finish({ ...materials, wall: e.target.value })}
              >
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
                  Room {id}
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
          <button
            className="primary"
            disabled={!!status || busy || changing}
            onClick={download}
          >
            <Fa name="download" />
            {busy ? "Rendering…" : "Download PNG"}
          </button>
        </fieldset>
      </div>
    </dialog>
  );
}
