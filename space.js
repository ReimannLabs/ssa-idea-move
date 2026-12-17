import { inflateSync } from "node:zlib";
const point = (p) =>
  Array.isArray(p) &&
  p.length === 2 &&
  p.every((x) => Number.isFinite(x) && x >= 0 && x <= 250);
const polygon = (p) =>
  Array.isArray(p) &&
  p.length >= 3 &&
  p.length <= 64 &&
  p.every(
    (v, i) => point(v) && v.some((n, j) => n !== p[(i + 1) % p.length][j]),
  );
export function decodePlan(code) {
  const plan = JSON.parse(
    inflateSync(Buffer.from(code.trim(), "base64url"), {
      maxOutputLength: 32768,
    }),
  );
  if (
    !polygon(plan.hall) ||
    typeof plan.hallLabel !== "string" ||
    !Array.isArray(plan.rooms) ||
    plan.rooms.length !== 5
  )
    throw Error();
  const ids = new Set();
  for (const [id, size, center, vertices, openings] of plan.rooms) {
    if (
      typeof id !== "string" ||
      !/^[A-Z]$/.test(id) ||
      ids.has(id) ||
      typeof size !== "string" ||
      !point(center) ||
      !polygon(vertices) ||
      !Array.isArray(openings) ||
      openings.length > 64
    )
      throw Error();
    ids.add(id);
    const ends = new Map();
    for (const [edge, start, width, type = "glass"] of openings) {
      if (
        !Number.isInteger(edge) ||
        !Number.isFinite(start) ||
        !Number.isFinite(width) ||
        width <= 0 ||
        start < (ends.get(edge) || 0) ||
        !["glass", "roll", "door"].includes(type)
      )
        throw Error();
      const [x, z] = vertices[edge],
        [a, b] = vertices[(edge + 1) % vertices.length];
      if (start + width > Math.hypot(a - x, b - z) + 0.001) throw Error();
      ends.set(edge, start + width);
    }
  }
  return plan;
}
