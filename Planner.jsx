import { placement } from "./placement.js";
import React, { useState, useEffect, useRef } from "react";
import { catalog, parts } from "./furniture.js";
const base = "/api/admin/designs";
async function request(path = base, body) {
  const res = await fetch(
    path,
    body
      ? {
          method: "POST",
          headers: { "X-Move": "1", "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (!res.ok)
    throw Error(
      "Could not load or save the design. Check the fields and your session.",
    );
  return res.json();
}
const empty = { name: "", objects: [], colors: {} };
export function usePlan(shared) {
  const [grid, setGrid] = useState(shared ? 0 : 1),
    [walls, setWalls] = useState(!shared);
  const [plan, set] = useState(shared || empty),
    [list, reload] = useState([]),
    [error, warn] = useState(""),
    [dirty, mark] = useState(false),
    [selected, pick] = useState(-1),
    [busy, wait] = useState(false);
  async function run(fn) {
    try {
      wait(true);
      warn("");
      await fn();
      reload(await request());
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (!shared) run(async () => {});
  }, []);
  function change(patch) {
    mark(true);
    set((prev) => ({ ...prev, ...patch }));
  }
  function update(i, patch) {
    mark(true);
    set((prev) => ({
      ...prev,
      objects: prev.objects.map((o, j) => (i === j ? { ...o, ...patch } : o)),
    }));
  }
  function load(p) {
    set(p);
    mark(false);
    pick(-1);
  }
  function open(id) {
    if (!dirty || confirm("Discard unsaved changes?"))
      run(async () => load(id ? await request(base + "/" + id) : empty));
  }
  function save(copy) {
    run(async () => {
      const r = await request(base, {
        ...plan,
        file: copy ? undefined : plan.file,
      });
      load(await request(base + "/" + r.id));
      pick(selected);
    });
  }
  function publish() {
    if (
      !plan.published &&
      !confirm(
        "Publish this saved version, including the school floor plan and dimensions, to anyone on the internet? Only publish with school approval.",
      )
    )
      return;
    run(async () => {
      const result = await request(base + "/" + plan.id, {
        published: !plan.published,
      });
      set({ ...plan, ...result });
    });
  }
  return {
    grid,
    setGrid,
    walls,
    setWalls,
    move(i, point, data, free) {
      const o = plan.objects[i];
      if (o) update(i, placement(o, point, data, { grid, walls }, free));
    },
    plan,
    list,
    error,
    dirty,
    selected,
    pick,
    busy,
    change,
    update,
    open,
    save,
    publish,
  };
}
export function Versions({ state }) {
  const { plan, list, error, dirty, busy, change, open, save, publish } = state;
  const disabled = busy || !plan.name.trim();
  return (
    <>
      <div className="versionBar">
        <label>
          Version
          <select
            disabled={busy}
            value={plan.id || ""}
            onChange={(e) => open(e.target.value)}
          >
            <option value="">New design</option>
            {list.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} · v{d.version}
                {d.published ? " · Public" : ""}
              </option>
            ))}
          </select>
        </label>
        <label>
          Design name
          <input
            value={plan.name}
            maxLength={100}
            placeholder="Design name"
            onChange={(e) => change({ name: e.target.value })}
          />
        </label>
        <button disabled={disabled} onClick={() => save(false)}>
          {plan.id ? "Save version" : "Save design"}
        </button>
        {plan.id && (
          <>
            <button disabled={disabled} onClick={() => save(true)}>
              Save as new file
            </button>
            <button disabled={busy || dirty} onClick={publish}>
              {plan.published ? "Unpublish" : "Publish version"}
            </button>
          </>
        )}
        <a href="/designs" target="_blank" rel="noreferrer">
          Public gallery ↗
        </a>
      </div>
      {dirty && (
        <small>Unsaved changes · Saving creates a private version.</small>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
export function Arrange({ state, data, active }) {
  const {
    plan: { objects, colors },
    change,
    selected,
    pick,
    update,
  } = state;
  const [kind, choose] = useState("bench"),
    [edge, wall] = useState("");
  const room = data.rooms.find((r) => r[0] === active) || data.rooms[0];
  const walls = data.segments.filter(
    (s) => s.room === room[0] && s.type === "wall",
  );
  const key = walls.some((w) => w.key === edge) ? edge : room[0];
  const o = objects[selected];
  function add() {
    const [x, z] = room[2];
    let item = { kind, x, z, angle: 0, color: catalog[kind][3] };
    if (kind === "wall") {
      const s =
        walls.find((w) => w.key === key && w.l >= 5) ||
        walls.find((w) => w.l >= 5);
      if (!s) return;
      const midpoint = {
        x: s.x + (s.u * s.l) / 2 - s.v * 0.5,
        z: s.z + (s.v * s.l) / 2 + s.u * 0.5,
      };
      Object.assign(
        item,
        placement(
          item,
          midpoint,
          { ...data, segments: [s] },
          { grid: state.grid, walls: true },
        ),
      );
    } else Object.assign(item, placement(item, item, data, state));
    change({ objects: [...objects, item] });
    pick(objects.length);
  }
  return (
    <div className="arrange">
      <div>
        <h3>Room {room[0]} finishes</h3>
        <label>
          Wall
          <select value={key} onChange={(e) => wall(e.target.value)}>
            <option value={room[0]}>All walls</option>
            {walls.map((s, i) => (
              <option value={s.key} key={s.key}>
                Wall {i + 1} · {s.l.toFixed(1)} ft
              </option>
            ))}
          </select>
        </label>
        <label>
          Paint
          <input
            type="color"
            value={colors[key] || colors[room[0]] || "#f9f6e8"}
            onChange={(e) => {
              const next = { ...colors };
              if (key === room[0]) for (const w of walls) delete next[w.key];
              change({ colors: { ...next, [key]: e.target.value } });
            }}
          />
        </label>
      </div>
      <div>
        <h3>Furniture</h3>
        <label>
          Item
          <select value={kind} onChange={(e) => choose(e.target.value)}>
            {Object.entries(catalog).map(([id, [name]]) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button disabled={objects.length >= 300} onClick={add}>
          Add to room {room[0]}
        </button>
        {kind === "wall" && (
          <small>
            Uses the selected wall or the first segment at least 5 ft long.
          </small>
        )}
      </div>
      <div>
        <h3>Placement</h3>
        <label>
          Selection
          <select value={selected} onChange={(e) => pick(+e.target.value)}>
            <option value={-1}>Select an item</option>
            {objects.map((it, i) => (
              <option key={i} value={i}>
                {i + 1}. {catalog[it.kind][0]}
              </option>
            ))}
          </select>
        </label>
        {o && (
          <>
            <div className="coords">
              {["x", "z", "angle"].map((k) => (
                <label key={k}>
                  {k === "angle" ? "Angle °" : k === "x" ? "X (ft)" : "Y (ft)"}
                  <input
                    type="number"
                    step={k === "angle" ? 15 : state.grid || 0.01}
                    value={+o[k].toFixed(2)}
                    onChange={(e) =>
                      update(selected, {
                        [k]: Math.max(
                          k === "angle" ? -360 : 0,
                          Math.min(
                            k === "angle"
                              ? 360
                              : k === "x"
                                ? data.width
                                : data.depth,
                            +e.target.value,
                          ),
                        ),
                      })
                    }
                  />
                </label>
              ))}
            </div>
            <label>
              Finish
              <input
                type="color"
                value={o.color}
                onChange={(e) => update(selected, { color: e.target.value })}
              />
            </label>
            <div className="row">
              <button
                onClick={() =>
                  update(selected, { angle: (o.angle + 90) % 360 })
                }
              >
                Rotate
              </button>
              <button
                onClick={() => {
                  change({ objects: objects.filter((_, i) => i !== selected) });
                  pick(-1);
                }}
              >
                Remove
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
export function Symbols({ state, data, readOnly }) {
  const drag = useRef();
  return state.plan.objects.map((o, i) => {
    const [name, w, d] = catalog[o.kind];
    return (
      <g
        key={i}
        className={readOnly ? "" : "movable"}
        transform={`translate(${o.x} ${o.z}) rotate(${o.angle})`}
        onPointerDown={(e) => {
          if (readOnly) return;
          if (e.button !== 0) return;
          const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(
            e.currentTarget.ownerSVGElement.getScreenCTM().inverse(),
          );
          state.pick(i);
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = {
            i,
            dx: o.x - point.x,
            dz: o.z - point.y,
            pointer: e.pointerId,
          };
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onPointerMove={(e) => {
          if (
            readOnly ||
            drag.current?.i !== i ||
            drag.current.pointer !== e.pointerId
          )
            return;
          const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
            e.currentTarget.ownerSVGElement.getScreenCTM().inverse(),
          );
          state.move(
            i,
            { x: p.x + drag.current.dx, z: p.y + drag.current.dz },
            data,
            e.altKey,
          );
        }}
      >
        <title>{name}</title>
        <rect x={-w / 2} y={-d / 2} width={w} height={d} fill="transparent" />
        {parts(o)
          .sort((a, b) => a.y - b.y)
          .map(({ x, z, c, a, b }, k) => (
            <rect
              key={k}
              x={x - a / 2}
              y={z - b / 2}
              width={a}
              height={b}
              fill={c}
              stroke="#253c36"
              strokeWidth=".08"
            />
          ))}
        {o.kind === "cube" && (
          <circle r=".55" fill="#ffbc36" stroke="#573501" strokeWidth=".15" />
        )}
        {state.selected === i && (
          <rect
            x={-w / 2 - 0.2}
            y={-d / 2 - 0.2}
            width={w + 0.4}
            height={d + 0.4}
            fill="none"
            stroke="#017e55"
            strokeWidth=".32"
          />
        )}
      </g>
    );
  });
}

export function SnapTools({ state, data }) {
  const item = state.plan.objects[state.selected];
  return (
    <div className="snapTools">
      <label>
        Grid
        <select
          aria-label="Grid spacing"
          value={state.grid}
          onChange={(e) => state.setGrid(+e.target.value)}
        >
          <option value="0">Off</option>
          <option value="0.25">3 in</option>
          <option value="0.5">6 in</option>
          <option value="1">1 ft</option>
          <option value="2">2 ft</option>
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={state.walls}
          onChange={(e) => state.setWalls(e.target.checked)}
        />{" "}
        Snap to walls
      </label>
      {item && (
        <button
          disabled={!state.grid && !state.walls}
          onClick={() => state.move(state.selected, item, data, false)}
        >
          Snap selected
        </button>
      )}
      <small>Hold Alt while dragging for free placement.</small>
    </div>
  );
}
