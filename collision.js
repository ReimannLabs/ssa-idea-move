import { parts, desktops } from "./furniture.js";
// World-space solids, in feet. Ignore seams narrower than 1/8 inch.
const cache = new WeakMap(),
  eps = 1 / 96;
function solids(o) {
  if (cache.has(o)) return cache.get(o);
  const angle = (o.angle * Math.PI) / 180,
    c = Math.cos(angle),
    s = Math.sin(angle),
    work = desktops(o).length;
  let radius = 0;
  const pieces = parts(o).map((p) => {
    const t = angle + ((p.yaw || 0) * Math.PI) / 180,
      u = Math.cos(t),
      v = Math.sin(t);
    radius = Math.max(radius, Math.hypot(p.x, p.z) + Math.hypot(p.a, p.b) / 2);
    return {
      x: o.x + p.x * c - p.z * s,
      z: o.z + p.x * s + p.z * c,
      y: p.y,
      top: p.y + p.h,
      surface: work && p.y >= 1.8 && p.a >= 1.6 && p.b >= 1.5 && p.h < 0.4,
      axes: [
        [u, v, p.a / 2],
        [-v, u, p.b / 2],
      ],
      round: p.round ? p.a / 2 : 0,
    };
  });
  const result = { pieces, radius };
  cache.set(o, result);
  return result;
}
function intersects(a, b) {
  if (
    !(a.surface && b.surface) &&
    Math.min(a.top, b.top) - Math.max(a.y, b.y) <= eps
  )
    return false;
  const dx = b.x - a.x,
    dz = b.z - a.z;
  if (a.round && b.round) return Math.hypot(dx, dz) < a.round + b.round - eps;
  if (a.round || b.round) {
    const box = a.round ? b : a;
    const gaps = box.axes.map(([u, v, r]) =>
      Math.max(0, Math.abs(dx * u + dz * v) - r),
    );
    return Math.hypot(...gaps) < (a.round || b.round) - eps;
  }
  // Separating axis test for rotated rectangular components.
  function separated(p, q) {
    return p.axes.some(
      ([u, v, r]) =>
        Math.abs(dx * u + dz * v) >=
        r -
          eps +
          q.axes.reduce((n, [x, z, w]) => n + w * Math.abs(u * x + v * z), 0),
    );
  }
  return !separated(a, b) && !separated(b, a);
}
export function overlap(a, b) {
  const A = solids(a),
    B = solids(b);
  return (
    Math.hypot(a.x - b.x, a.z - b.z) < A.radius + B.radius &&
    A.pieces.some((p) => B.pieces.some((q) => intersects(p, q)))
  );
}
export function conflict(items, prior = []) {
  for (let i = 0; i < items.length; i++)
    for (let j = 0; j < i; j++) {
      if (items[i] === prior[i] && items[j] === prior[j]) continue;
      if (
        overlap(items[i], items[j]) &&
        !(prior[i] && prior[j] && overlap(prior[i], prior[j]))
      )
        return [j, i];
    }
}

// Treat the opening and perimeter railing as unavailable floor space.
export function overCutout(item, cutouts) {
  if (!cutouts?.length) return false;
  return cutouts.some(({ x, y, w, h }) => {
    const opening = {
      x: x + w / 2,
      z: y + h / 2,
      y: -1,
      top: 3.6,
      axes: [
        [1, 0, w / 2 + 0.07],
        [0, 1, h / 2 + 0.07],
      ],
    };
    return solids(item).pieces.some((piece) => intersects(piece, opening));
  });
}
