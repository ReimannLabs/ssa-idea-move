// Dimensions and openings are measured in feet, clockwise from the north-west corner.
export const floors = {
  terrazzo: "#dedbd1",
  planks: "#e4be8d",
  carpet: "#a2bdc9",
};
export const walls = { block: "#dfdfd6", plaster: "#faf3e6" };
export const ground = {
  Lawn: "#afc99e",
  Paving: "#bbc4c7",
  Courtyard: "#d9bc9a",
};
export const letter = (i) => String.fromCharCode(65 + i);
export const pieces = (r) => r.parts || [r];
export const contains = (r, x, y) =>
  pieces(r).some(
    (p) => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h,
  );
const overlaps = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const rectangle = ({ x, y, w, h }) => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
const cache = new WeakMap();
// Cancel opposite one-foot edges. A single clockwise cycle is the merged perimeter.
export function corners(room) {
  if (!room.parts) return rectangle(room);
  if (cache.has(room)) return cache.get(room);
  const edges = new Map();
  for (const p of room.parts) {
    const pts = rectangle(p);
    pts.forEach(([x, y], i) => {
      const [a, b] = pts[(i + 1) % 4],
        u = Math.sign(a - x),
        v = Math.sign(b - y);
      for (let j = 0; j < Math.abs(a - x) + Math.abs(b - y); j++) {
        const from = [x + j * u, y + j * v],
          to = [from[0] + u, from[1] + v];
        if (!edges.delete(to + ":" + from))
          edges.set(from + ":" + to, [from, to]);
      }
    });
  }
  const next = new Map([...edges.values()].map(([a, b]) => [String(a), b]));
  const first = [...edges.values()]
    .map(([p]) => p)
    .sort(([x, y], [a, b]) => y - b || x - a)[0];
  const points = [];
  let p = first;
  while (p && next.has(String(p))) {
    points.push(p);
    const key = String(p);
    p = next.get(key);
    next.delete(key);
  }
  if (points.length !== edges.size || String(p) !== String(first))
    throw Error("Select rooms sharing walls without enclosing a gap.");
  const result = points.filter(([x, y], i) => {
    const a = points[(i + points.length - 1) % points.length],
      b = points[(i + 1) % points.length];
    return a[0] !== b[0] && a[1] !== b[1];
  });
  cache.set(room, result);
  return result;
}
export function sides(room) {
  const pts = corners(room);
  return pts.map(([x, y], edge) => {
    const [a, b] = pts[(edge + 1) % pts.length],
      u = Math.sign(a - x),
      v = Math.sign(b - y);
    return {
      x,
      y,
      u,
      v,
      edge,
      length: Math.abs(a - x) + Math.abs(b - y),
      direction: u === 1 ? 0 : v === 1 ? 1 : u === -1 ? 2 : 3,
    };
  });
}
export function line(room, edge, start = 0, length = 0) {
  const { x, y, u, v } = sides(room)[edge];
  return [
    x + start * u,
    y + start * v,
    x + (start + length) * u,
    y + (start + length) * v,
  ];
}
export const doorStyles = {
  solid: "Solid wood",
  glazed: "Glass panel",
  double: "Double wood",
  doubleGlass: "Double glass",
  sliding: "Sliding glass",
};
export const alignments = {
  manual: "Custom offset",
  start: "Wall start",
  quarter: "¼ point",
  center: "Center",
  threeQuarter: "¾ point",
  end: "Wall end",
};
export function positionOpening(o, length) {
  const spare = Math.max(0, length - o.width);
  const anchor = {
    start: 0,
    quarter: 0.25,
    center: 0.5,
    threeQuarter: 0.75,
    end: 1,
  }[o.align];
  if (typeof anchor !== "number") return o;
  return {
    ...o,
    start: Math.min(spare, Math.max(0, length * anchor - o.width / 2)),
  };
}
// Local x follows the wall clockwise. Positive depth points into the source room.
export function doorLeaves(
  width,
  { style = "solid", hinge = "start", swing = "in" } = {},
) {
  const paired = style === "double" || style === "doubleGlass";
  const span = paired ? width / 2 : width;
  return (paired ? [0, width] : [hinge === "end" ? width : 0]).map((at) => ({
    at,
    span,
    side: at === 0 ? 1 : -1,
    depth: swing === "out" ? -1 : 1,
    sliding: style === "sliding",
    glazed: ["glazed", "doubleGlass", "sliding"].includes(style),
  }));
}
export function mergeRooms(rooms) {
  if (rooms.length < 2) throw Error("Select two or more adjoining spaces.");
  const parts = rooms.flatMap(pieces).map(({ x, y, w, h }) => ({ x, y, w, h }));
  const x = Math.min(...parts.map((p) => p.x)),
    y = Math.min(...parts.map((p) => p.y));
  const w = Math.max(...parts.map((p) => p.x + p.w)) - x,
    h = Math.max(...parts.map((p) => p.y + p.h)) - y;
  const merged = { ...rooms[0], x, y, w, h, openings: [], parts };
  const perimeter = sides(merged);
  if (perimeter.length === 4) delete merged.parts;
  for (const r of rooms)
    for (const o of r.openings) {
      const [a, b] = line(r, o.edge, o.start),
        { u, v } = sides(r)[o.edge];
      for (const s of perimeter) {
        const start = (a - s.x) * u + (b - s.y) * v;
        if (
          s.u === u &&
          s.v === v &&
          (u ? s.y === b : s.x === a) &&
          start >= 0 &&
          start + o.width <= s.length
        )
          merged.openings.push({ ...o, edge: s.edge, start, align: "manual" });
      }
    }
  return merged;
}
function validBox({ x, y, w, h }, min) {
  return (
    [x, y, w, h].every(Number.isInteger) &&
    x >= 0 &&
    y >= 0 &&
    w >= min &&
    h >= min &&
    x + w <= 120 &&
    y + h <= 80
  );
}
function covers(room, cut, pad) {
  for (let x = cut.x - pad + 0.5; x < cut.x + cut.w + pad; x++)
    for (let y = cut.y - pad + 0.5; y < cut.y + cut.h + pad; y++)
      if (!contains(room, x, y)) return false;
  return true;
}
export function buildLevel(level, below = null) {
  const { rooms, site, cutouts = [] } = level;
  if (
    !Object.hasOwn(ground, site) ||
    !Array.isArray(rooms) ||
    !rooms.length ||
    rooms.length > 26
  )
    throw Error("Draw 1–26 spaces on each floor.");
  const holes = rooms.map(() => []),
    styles = {},
    occupied = [];
  const outlines = rooms.map((r, i) => {
    const { name, wall, floor, openings } = r;
    if (
      !validBox(r, 4) ||
      !Array.isArray(pieces(r)) ||
      !pieces(r).length ||
      pieces(r).length > 64
    )
      throw Error("Keep spaces on site and at least 4 ft wide and deep.");
    for (const p of pieces(r)) {
      if (
        !validBox(p, 4) ||
        p.x < r.x ||
        p.y < r.y ||
        p.x + p.w > r.x + r.w ||
        p.y + p.h > r.y + r.h
      )
        throw Error("Check the room dimensions.");
      if (occupied.some((b) => overlaps(p, b)))
        throw Error("Spaces may touch but cannot overlap.");
      occupied.push(p);
    }
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 40 ||
      !Object.hasOwn(floors, floor) ||
      !Object.hasOwn(walls, wall) ||
      !Array.isArray(openings) ||
      openings.length > 100
    )
      throw Error("Check the room name and finishes.");
    styles[letter(i)] = { floor, wall, name, cutouts: [] };
    return sides(r);
  });
  if (!Array.isArray(cutouts) || cutouts.length > 48)
    throw Error("Use up to 48 cutouts per floor.");
  cutouts.forEach((c, i) => {
    if (!validBox(c, 2)) throw Error("Cutouts must be at least 2 × 2 ft.");
    const parent = rooms.findIndex((r) => covers(r, c, 1));
    if (
      parent === -1 ||
      cutouts
        .slice(0, i)
        .some((p) =>
          overlaps(c, { x: p.x - 1, y: p.y - 1, w: p.w + 2, h: p.h + 2 }),
        )
    )
      throw Error("Leave 1 ft between the cutout and walls or other openings.");
    if (!below?.rooms?.some((r) => covers(r, c, 0)))
      throw Error("Draw the opening above a space on the floor below.");
    styles[letter(parent)].cutouts.push(c);
  });
  rooms.forEach((r, i) => {
    for (const o of r.openings) {
      const {
        edge,
        start,
        width,
        type,
        style = "solid",
        swing = "in",
        hinge = "start",
        align = "manual",
      } = o;
      const s = outlines[i][edge];
      if (
        !s ||
        !Number.isInteger(edge) ||
        ![start, width].every(
          (n) => Number.isFinite(n) && Number.isInteger(n * 8),
        ) ||
        !Object.hasOwn(alignments, align) ||
        positionOpening(o, s.length).start !== start ||
        !Object.hasOwn(doorStyles, style) ||
        !["in", "out"].includes(swing) ||
        !["start", "end"].includes(hinge) ||
        width < 2 ||
        start < 0 ||
        start + width > s.length ||
        !["door", "glass", "passage"].includes(type)
      )
        throw Error("Fit each door or window within its wall.");
      holes[i].push(
        type === "door"
          ? [edge, start, width, type, { style, swing, hinge }]
          : [edge, start, width, type],
      );
      const [, , a, b] = line(r, edge, start, width);
      outlines.forEach((list, j) => {
        if (i === j) return;
        for (const t of list) {
          if (s.u !== -t.u || s.v !== -t.v || (s.u ? b !== t.y : a !== t.x))
            continue;
          const from = (a - t.x) * t.u + (b - t.y) * t.v;
          if (from + width <= 0 || from >= t.length) continue;
          if (from < 0 || from + width > t.length)
            throw Error("Move the opening clear of the adjoining corner.");
          holes[j].push(
            type === "door"
              ? [t.edge, from, width, type, { mirror: true }]
              : [t.edge, from, width, type],
          );
        }
      });
    }
  });
  const plan = rooms.map((r, i) => {
    const list = holes[i].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    list.forEach(([edge, start], j) => {
      const prev = list[j - 1];
      if (prev?.[0] === edge && prev[1] + prev[2] > start)
        throw Error("Openings overlap. A shared wall only needs one opening.");
    });
    const parts = pieces(r),
      largest = parts.reduce((a, b) => (a.w * a.h > b.w * b.h ? a : b));
    let center = [largest.x + largest.w / 2, largest.y + largest.h / 2];
    const cuts = styles[letter(i)].cutouts;
    if (cuts.some((c) => contains(c, ...center))) {
      let best = -1;
      for (const p of parts)
        for (let x = p.x + 1; x < p.x + p.w; x++)
          for (let y = p.y + 1; y < p.y + p.h; y++) {
            const score = Math.min(
              x - p.x,
              p.x + p.w - x,
              y - p.y,
              p.y + p.h - y,
              ...cuts.map((c) =>
                Math.max(c.x - x, x - c.x - c.w, c.y - y, y - c.y - c.h),
              ),
            );
            if (score > best) {
              best = score;
              center = [x, y];
            }
          }
    }
    return [
      letter(i),
      r.parts
        ? parts.reduce((n, p) => n + p.w * p.h, 0) + " sq ft"
        : r.w + " × " + r.h + " ft",
      center,
      corners(r),
      list,
    ];
  });
  return {
    rooms: plan,
    styles,
    site,
    hall: [],
    hallLabel: "",
    experimental: true,
    cutouts,
  };
}
export function floorPlan(levels, index) {
  const plan = buildLevel(levels[index], levels[index - 1]);
  if (plan.cutouts.length) plan.below = floorPlan(levels, index - 1);
  return plan;
}
export function validateBuilding(levels) {
  levels.forEach((level, i) => {
    try {
      buildLevel(level, levels[i - 1]);
    } catch (err) {
      throw Error("Floor " + (i + 1) + " · " + err.message);
    }
  });
}
// Preview the shell with all stories aligned to the same site origin.
export function buildingShell(levels) {
  const merged = {
    ...buildLevel(levels[0]),
    rooms: [],
    styles: {},
    stories: levels.length,
  };
  levels.forEach((level, i) => {
    const plan = buildLevel(level, levels[i - 1]);
    for (const [id, ...rest] of plan.rooms) {
      const key = i + 1 + "." + id;
      merged.rooms.push([key, ...rest]);
      merged.styles[key] = { ...plan.styles[id], elevation: i * 10.3 };
    }
  });
  return merged;
}
