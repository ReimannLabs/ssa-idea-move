import { dimensions, desktops } from "./furniture.js";

export function inRoom({ x, z }, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [a, b] = points[i],
      [c, d] = points[j];
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a)
      inside = !inside;
  }
  return inside;
}

// Ordinary furniture follows continuous sill and wall runs. Mounts need solid wall.
function runs(segments) {
  const out = [];
  for (const s of segments) {
    if (s.type !== "wall" && !(s.type === "glass" && s.edge !== undefined)) {
      out.push(s);
      continue;
    }
    const prev = out.at(-1);
    if (
      s.edge !== undefined &&
      prev?.type === "wall" &&
      s.room === prev.room &&
      prev.edge === s.edge
    )
      prev.l += s.l;
    else out.push({ ...s, type: "wall" });
  }
  return out;
}
// Feet from the wall centerline to the outside of its baseboard.
const trim = 0.36;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function placement(item, point, data, { grid, walls }, free = false) {
  const round = (n) => (!free && grid ? Math.round(n / grid) * grid : n);
  const { x, z } = point;
  const base = {
    x: clamp(round(x), 0, data.width),
    z: clamp(round(z), 0, data.depth),
  };
  if (mounted(item.kind))
    return (
      mountPoint(item, point, data, free ? 0 : grid)?.pos ?? {
        x: item.x,
        z: item.z,
        angle: item.angle,
      }
    );
  if (free || !walls) return base;
  const [, width, depth] = dimensions(item);
  let distance = 1.25,
    best;
  for (const s of runs(data.segments)) {
    if (s.type !== "wall" || s.l < width) continue;
    const dx = x - s.x,
      dz = z - s.z;
    // Room polygons run clockwise on the plan. The left normal in x/z
    // points into the classroom. Never attract from across a shared wall.
    const inward = dz * s.u - dx * s.v;
    if (inward < 0) continue;
    const along = dx * s.u + dz * s.v;
    const offset = depth / 2 + trim;
    const margin = width / 2 + Math.min(trim, (s.l - width) / 2);
    const center = clamp(along, margin, s.l - margin);
    const diff = Math.hypot(center - along, Math.max(0, inward - offset));
    if (diff >= distance) continue;
    distance = diff;
    // Use the global grid along axis-aligned walls; wall contact wins
    // on the perpendicular axis and where a grid point would overhang.
    const t = clamp(
      (base.x - s.x) * s.u + (base.z - s.z) * s.v,
      margin,
      s.l - margin,
    );
    best = {
      x: s.x + t * s.u - offset * s.v,
      z: s.z + t * s.v + offset * s.u,
      angle: (Math.atan2(s.v, s.u) * 180) / Math.PI,
    };
  }
  return best || base;
}

export const mounted = (k) => ["wall", "peg", "counter"].includes(k);
// Wall fixtures must face a classroom even when ordinary snapping is disabled.
export function mountPoint(item, point, data, grid = 0, room) {
  const [, width, depth] = dimensions(item);
  let best,
    distance = Infinity;
  for (const s of data.segments) {
    if (s.type !== "wall" || s.l + 1e-7 < width || (room && s.room !== room))
      continue;
    const edge = width / 2 + Math.min(trim, (s.l - width) / 2);
    const t = (point.x - s.x) * s.u + (point.z - s.z) * s.v;
    const along = clamp(
      grid ? Math.round(t / grid) * grid : t,
      s.startCorner === false ? width / 2 : edge,
      s.l - (s.endCorner === false ? width / 2 : edge),
    );
    const off = trim + depth / 2;
    const x = s.x + s.u * along - s.v * off,
      z = s.z + s.v * along + s.u * off;
    const score = Math.hypot(x - point.x, z - point.z);
    if (score >= distance) continue;
    distance = score;
    best = {
      segment: s,
      pos: { x, z, angle: (Math.atan2(s.v, s.u) * 180) / Math.PI },
    };
  }
  return best;
}
export function fitCounter(o, data) {
  const s = mountPoint(o, o, data)?.segment;
  if (!s) return;
  const width = Math.max(
    2,
    s.l -
      (s.startCorner === false ? 0 : trim) -
      (s.endCorner === false ? 0 : trim),
  );
  const next = { ...o, width };
  return {
    width,
    ...mountPoint(
      next,
      { x: s.x + (s.u * s.l) / 2, z: s.z + (s.v * s.l) / 2 },
      { segments: [s] },
    ).pos,
  };
}

// Translate the selection as one unit. Only fixtures must follow a wall.
export function translateSelection(objects, indices, dx, dz, data) {
  const chosen = indices.map((i) => objects[i]);
  const limit = (key, delta, max) =>
    clamp(
      delta,
      -Math.min(...chosen.map((o) => o[key])),
      max - Math.max(...chosen.map((o) => o[key])),
    );
  dx = limit("x", dx, data.width);
  dz = limit("z", dz, data.depth);
  return chosen.map((o) => {
    const pos = { x: o.x + dx, z: o.z + dz };
    return { ...o, ...(mounted(o.kind) ? mountPoint(o, pos, data)?.pos : pos) };
  });
}

// Preserve object identity by returning the row in selection order, even when
// the desks were selected in reverse order. Dragging anchors the grabbed desk.
export function canLineUp(items) {
  return (
    items.length > 1 &&
    items.every(
      (o) =>
        desktops(o).length &&
        !mounted(o.kind) &&
        !["round", "blueRound"].includes(o.kind),
    )
  );
}
export function wallRow(items, data, room, drag) {
  if (!canLineUp(items)) return;
  const desks = items.map((o, i) => {
    const [, w, d] = dimensions(o);
    return { o, i, w, d };
  });
  const width = desks.reduce((sum, p) => sum + p.w, 0);
  let best,
    score = Infinity;
  for (const s of runs(data.segments)) {
    if (
      s.type !== "wall" ||
      (room && room !== s.room) ||
      s.l < width + trim * 2
    )
      continue;
    const along = (p) => (p.x - s.x) * s.u + (p.z - s.z) * s.v;
    const inward = (p) => (p.z - s.z) * s.u - (p.x - s.x) * s.v;
    if (
      !room &&
      data.rooms &&
      !data.rooms.some(
        (r) => r[0] === s.room && inRoom(drag?.point || items[0], r[3]),
      )
    )
      continue;
    const sorted = [...desks].sort(
      (a, b) => along(a.o) - along(b.o) || a.i - b.i,
    );
    let cursor = 0,
      desired = 0;
    for (const p of sorted) {
      p.center = cursor + p.w / 2;
      cursor += p.w;
      if (drag) {
        if (p.i === drag.index) desired = along(drag.point) - p.center;
      } else desired += (along(p.o) - p.center) / items.length;
    }
    const start = clamp(desired, trim, s.l - trim - width);
    const row = [];
    let distance = 0;
    for (const p of sorted) {
      const t = start + p.center,
        offset = trim + p.d / 2;
      row[p.i] = {
        ...p.o,
        x: s.x + t * s.u - offset * s.v,
        z: s.z + t * s.v + offset * s.u,
        angle: (Math.atan2(s.v, s.u) * 180) / Math.PI,
      };
      if (!drag || drag.index === p.i) {
        const point = drag?.point || p.o;
        const gap = inward(point) - offset;
        distance += Math.hypot(t - along(point), drag ? Math.max(0, gap) : gap);
      }
    }
    if (drag && (distance > 1.25 || inward(drag.point) < 0)) continue;
    if (distance < score) {
      best = row;
      score = distance;
    }
  }
  return best;
}
