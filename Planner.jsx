import {
  translateSelection,
  wallRow,
  placement,
  mounted,
  mountPoint,
} from "./placement.js";
import React, { useState, useEffect, useRef } from "react";
import { conflict, overCutout } from "./collision.js";
import { dimensions, parts } from "./furniture.js";
async function request(path, body) {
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
  if (res.status === 409)
    throw Error("This project changed elsewhere. Reload before deleting it.");
  if (!res.ok)
    throw Error(
      "Could not load or save the design. Check the fields and your session.",
    );
  return res.json();
}
const empty = { name: "Untitled design", objects: [], colors: {} };
export function usePlan(shared, data, active, building, floor = 0) {
  const prefix = building ? "/api/admin/lab/" + building.id : "/api/admin";
  const base = prefix + "/designs",
    storageKey = building ? "lab-" + building.id : "activeSpaceProject";
  function snapshotLevels(p) {
    return building?.levels.map((_, i) =>
      i === floor
        ? { objects: p.objects, colors: p.colors }
        : p.levels?.[i] || { objects: [], colors: {} },
    );
  }
  function switchFloor(next) {
    if (!building || busy) return;
    const levels = snapshotLevels(live.current);
    history.current = { past: [], future: [] };
    pick(-1);
    endDrag();
    // Attach mounted items only after the destination geometry has loaded.
    live.current = { ...live.current, levels, ...levels[next] };
    set(live.current);
  }

  const [grid, setGrid] = useState(shared ? 0 : 1),
    [walls, setWalls] = useState(!shared);
  const [plan, set] = useState(shared || empty),
    [list, reload] = useState([]),
    [error, warn] = useState(""),
    [dirty, mark] = useState(false),
    [selection, setSelection] = useState([]),
    [multi, setMulti] = useState(false),
    [busy, wait] = useState(shared ? "" : "Loading"),
    [dragging, drag] = useState(false);
  const selected = selection.at(-1) ?? -1;
  const projects = React.useMemo(() => {
    const byFile = new Map();
    for (const v of list) {
      if (!byFile.has(v.file))
        byFile.set(v.file, {
          file: v.file,
          title: v.projectTitle || v.name,
          versions: [],
        });
      const project = byFile.get(v.file);
      project.versions.push(v);
      if (v.version === 1) project.title = v.projectTitle || v.name;
    }
    return [...byFile.values()];
  }, [list]);
  const project = projects.find((p) => p.file === plan.file);
  useEffect(() => {
    if (!shared && plan.file) sessionStorage.setItem(storageKey, plan.file);
  }, [plan.file, shared]);

  function pick(i) {
    setSelection(i < 0 ? [] : [i]);
    if (i < 0) setMulti(false);
  }
  function toggleItem(i) {
    setSelection((ids) =>
      ids.includes(i) ? ids.filter((j) => j !== i) : [...ids, i],
    );
  }
  function begin(i, event) {
    event.preventDefault();
    document.activeElement?.blur?.();
    if (multi || event.shiftKey || event.ctrlKey || event.metaKey) {
      toggleItem(i);
      return false;
    }
    if (!selection.includes(i)) pick(i);
    return true;
  }
  const dragOrigin = useRef();
  function shift(dx, dz, group, origin = live.current.objects) {
    const objects = [...live.current.objects];
    const moved = translateSelection(origin, selection, dx, dz, data);
    selection.forEach((index, j) => (objects[index] = moved[j]));
    commit({ objects }, group);
  }
  const history = useRef({ past: [], future: [] }),
    lock = useRef(false),
    live = useRef(plan);
  const layout = useRef();
  layout.current = data;
  function replace(next) {
    if (layout.current && next.objects !== live.current.objects)
      next = attach(next);

    live.current = next;
    set(next);
  }
  function attach(p) {
    return {
      ...p,
      objects: p.objects.map((o) =>
        mounted(o.kind)
          ? { ...o, ...mountPoint(o, o, layout.current)?.pos }
          : o,
      ),
    };
  }
  useEffect(() => {
    if (data) replace(attach(live.current));
  }, [data]);
  function load(p) {
    history.current = { past: [], future: [] };
    replace(p.levels ? { ...p, ...p.levels[floor] } : p);
    pick(-1);
    mark(false);
    warn("");
  }
  useEffect(() => {
    if (shared) return;
    let gone = false;
    request(base)
      .then(async (rows) => {
        const last =
          rows.find((v) => v.file === sessionStorage.getItem(storageKey)) ||
          rows[0];
        const recent = last ? await request(base + "/" + last.id) : empty;
        if (!gone) {
          reload(rows);
          load(recent);
        }
      })
      .catch((e) => {
        if (!gone) warn(e.message);
      })
      .finally(() => {
        if (!gone) wait("");
      });
    return () => {
      gone = true;
    };
  }, []);
  const [prevent, setPrevent] = useState(true),
    [blocked, block] = useState("");
  useEffect(() => {
    if (blocked) {
      const t = setTimeout(() => block(""), 2800);
      return () => clearTimeout(t);
    }
  }, [blocked]);
  const collision = React.useMemo(
    () => (shared ? null : conflict(plan.objects)),
    [plan.objects, shared],
  );
  function commit(patch, group) {
    if (
      prevent &&
      patch.objects &&
      patch.objects.length >= live.current.objects.length
    ) {
      const placed = attach(patch).objects;
      if (
        data?.cutouts?.length &&
        placed.some(
          (item, i) =>
            item !== live.current.objects[i] && overCutout(item, data.cutouts),
        )
      ) {
        block("Keep furniture clear of floor openings.");
        return false;
      }
      const hit = conflict(placed, live.current.objects);
      if (hit) {
        block(
          "Overlap blocked · " +
            hit
              .map((i) => dimensions(patch.objects[i])[0] + " #" + (i + 1))
              .join(" and "),
        );
        return false;
      }
    }
    block("");
    const h = history.current;
    const now = performance.now();
    if (
      !group ||
      group !== h.group ||
      (!group.startsWith("drag") && now - h.time > 650)
    ) {
      h.past.push(live.current);
      if (h.past.length > 80) h.past.shift();
    }
    h.group = group;
    h.time = now;
    h.future = [];
    replace({ ...live.current, ...patch });
    mark(true);
    warn("");
    return true;
  }
  function travel(back) {
    const h = history.current,
      from = back ? h.past : h.future,
      to = back ? h.future : h.past;
    if (!from.length) return;
    const { name, objects, colors } = from.pop();
    to.push(live.current);
    h.group = null;
    replace({ ...live.current, name, objects, colors });
    mark(true);
    pick(-1);
    warn("");
  }
  function update(i, patch, group) {
    commit(
      {
        objects: live.current.objects.map((o, j) =>
          i === j ? { ...o, ...patch } : o,
        ),
      },
      group,
    );
  }
  function endDrag() {
    dragOrigin.current = null;
    history.current.group = null;
    drag(false);
  }
  async function run(label, fn) {
    if (lock.current || busy) return false;
    lock.current = true;
    wait(label);
    warn("");
    try {
      await fn();
      return true;
    } catch (e) {
      warn(e.message);
      return false;
    } finally {
      lock.current = false;
      wait("");
    }
  }
  async function persist(snapshot) {
    const meta = await request(base, {
      name: snapshot.name.trim() || empty.name,
      file: snapshot.file,
      ...(building
        ? { levels: snapshotLevels(snapshot) }
        : { objects: snapshot.objects, colors: snapshot.colors }),
    });
    meta.pending = 0;
    meta.shared = 0;
    reload((rows) => [meta, ...rows]);
    return meta;
  }
  async function flush() {
    const snapshot = live.current;
    const meta = await persist(snapshot);
    const changed = live.current !== snapshot;
    replace({
      ...live.current,
      ...meta,
      name: changed ? live.current.name : meta.name,
    });
    mark(changed);
  }
  function save() {
    return run("Saving", flush);
  }
  function open(id) {
    return run("Loading", async () => {
      if (dirty) await flush();
      load(await request(base + "/" + id));
    });
  }
  function create(title, copy) {
    return run("Loading", async () => {
      if (dirty) await flush();
      const { objects, colors } = copy ? live.current : empty;
      const first = {
        name: title,
        objects,
        colors,
        levels: snapshotLevels(copy ? live.current : empty),
      };
      const meta = await persist(first);
      load({ ...first, ...meta });
    });
  }
  function manage(action, title) {
    if (!project) return false;
    return run("Loading", async () => {
      const versions = project.versions;
      const next = projects.find((p) => p !== project);
      const fallback =
        action === "delete" && next
          ? await request(base + "/" + next.versions[0].id)
          : empty;
      const result = await request(
        (building ? prefix + "/projects/" : "/api/admin/space-projects/") +
          project.file,
        {
          action,
          title,
          latest: versions[0].id,
          published: versions.filter((v) => v.published).map((v) => v.id),
        },
      );
      if (action === "rename") {
        reload((rows) =>
          rows.map((v) =>
            v.file === project.file ? { ...v, projectTitle: result.title } : v,
          ),
        );
      } else {
        reload((rows) => rows.filter((v) => v.file !== project.file));
        load(fallback);
      }
    });
  }
  useEffect(() => {
    if (!dirty || shared) return;
    const before = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", before);
    const timer =
      !busy && !dragging && !error ? setTimeout(() => save(), 3000) : null;
    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeunload", before);
    };
  }, [dirty, plan, busy, dragging, error, shared]);
  function publish() {
    if (
      !plan.id ||
      dirty ||
      (!plan.published &&
        !confirm(
          "Publish this version, including TV images, the school floor plan and dimensions, for everyone to view? Confirm school approval first.",
        ))
    )
      return;
    visibility({ published: !plan.published });
  }
  function visibility(change) {
    if (dirty || !plan.id) return;
    run("Updating", async () => {
      const next = await request(base + "/" + plan.id, change);
      replace({ ...live.current, ...next });
      reload((rows) =>
        rows.map((r) => (r.id === plan.id ? { ...r, ...next } : r)),
      );
    });
  }
  return {
    plan,
    switchFloor,
    projects,
    project,
    create,
    manage,
    grid,
    setGrid,
    walls,
    setWalls,
    selected,
    selection,
    setSelection,
    begin,
    multi,
    setMulti,
    toggleItem,
    shift,
    pick,
    busy,
    dirty,
    error,
    open,
    save,
    publish,
    visibility,
    update,
    prevent,
    setPrevent,
    blocked,
    block,
    collision,
    change: commit,
    travel,
    canUndo: !!history.current.past.length,
    canRedo: !!history.current.future.length,
    startDrag() {
      dragOrigin.current = live.current.objects;
      history.current.group = null;
      drag(true);
    },
    endDrag,
    move(i, point, data, free) {
      const o = live.current.objects[i];
      if (o && selection.length > 1 && selection.includes(i)) {
        const snap = (n) => (free || !grid ? n : Math.round(n / grid) * grid);
        // A mounted anchor can move less than the pointer. Always measure from pointer-down.
        const origin = dragOrigin.current || live.current.objects;
        if (!selection.every((j) => origin[j])) return;
        if (walls && !free) {
          const row = wallRow(
            selection.map((j) => origin[j]),
            data,
            active,
            { point, index: selection.indexOf(i) },
          );
          if (row) {
            const objects = live.current.objects.slice();
            selection.forEach((id, n) => (objects[id] = row[n]));
            commit({ objects }, "drag" + i);
            return;
          }
        }
        shift(
          snap(point.x) - origin[i].x,
          snap(point.z) - origin[i].z,
          "drag" + i,
          origin,
        );

        return;
      }
      if (o && mounted(o.kind)) {
        const hit = mountPoint(o, point, data, free ? 0 : grid, active);
        if (hit) update(i, hit.pos, "drag" + i);
        return;
      }
      if (o)
        update(i, placement(o, point, data, { grid, walls }, free), "drag" + i);
    },
  };
}
export function Symbols({ state, data, readOnly }) {
  const drag = useRef();
  return state.plan.objects.map((o, i) => {
    const [name, w, d] = dimensions(o);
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
          if (!state.begin(i, e)) return;
          state.startDrag();
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = {
            i,
            dx: o.x - point.x,
            dz: o.z - point.y,
            pointer: e.pointerId,
          };
        }}
        onLostPointerCapture={() => {
          drag.current = null;
          state.endDrag();
        }}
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
          .map(({ x, z, c, a, b, round, yaw = 0 }, k) =>
            round ? (
              <circle
                key={k}
                cx={x}
                cy={z}
                r={a / 2}
                fill={c}
                stroke="#253c36"
                strokeWidth=".05"
              />
            ) : (
              <rect
                key={k}
                transform={`rotate(${yaw} ${x} ${z})`}
                x={x - a / 2}
                y={z - b / 2}
                width={a}
                height={b}
                fill={c}
                stroke="#253c36"
                strokeWidth=".08"
              />
            ),
          )}
        {state.collision?.includes(i) && (
          <rect
            x={-w / 2}
            y={-d / 2}
            width={w}
            height={d}
            stroke="#ba321e"
            strokeWidth=".12"
            fill="#ff523522"
            pointerEvents="none"
          />
        )}
        {(o.kind === "cube" || o.kind === "island") &&
          Array.from({ length: o.count || 1 }, (_, j) => (
            <circle
              key={j}
              cx={(j - ((o.count || 1) - 1) / 2) * 5}
              r=".39"
              fill="#ffbc36"
              stroke="#573501"
              strokeWidth=".09"
            />
          ))}
        {state.selection.includes(i) && (
          <rect
            x={-w / 2 - 0.2}
            y={-d / 2 - 0.2}
            width={w + 0.4}
            height={d + 0.4}
            fill="none"
            stroke="#0062cb"
            pointerEvents="none"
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
      {item && state.selection.length === 1 && (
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
