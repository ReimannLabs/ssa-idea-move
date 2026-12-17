import { dimensions } from "./furniture.js";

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
  if (free || !walls) return base;
  const [, width, depth] = dimensions(item);
  let distance = 1.25,
    best;
  for (const s of data.segments) {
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
