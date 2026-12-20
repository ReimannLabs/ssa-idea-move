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
export const corners = ({ x, y, w, h }) => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
export function line(room, edge, start = 0, length = 0) {
  const p = corners(room),
    [x, y] = p[edge],
    [a, b] = p[(edge + 1) % 4],
    u = Math.sign(a - x),
    v = Math.sign(b - y);
  return [
    x + start * u,
    y + start * v,
    x + (start + length) * u,
    y + (start + length) * v,
  ];
}
export function buildLevel(level) {
  const { rooms, site } = level;
  if (
    !Object.hasOwn(ground, site) ||
    !Array.isArray(rooms) ||
    !rooms.length ||
    rooms.length > 26
  )
    throw Error("Draw 1–26 spaces on each floor.");
  const holes = rooms.map(() => []);
  const styles = {};
  rooms.forEach((r, i) => {
    const { x, y, w, h, name, wall, floor, openings } = r;
    if (
      ![x, y, w, h].every(Number.isInteger) ||
      x < 0 ||
      y < 0 ||
      w < 4 ||
      h < 4 ||
      x + w > 120 ||
      y + h > 80
    )
      throw Error(
        "Keep spaces within the site and at least 4 ft wide and deep.",
      );
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 40 ||
      !Object.hasOwn(floors, floor) ||
      !Object.hasOwn(walls, wall) ||
      !Array.isArray(openings) ||
      openings.length > 48
    )
      throw Error("Check the room name and finishes.");
    if (
      rooms
        .slice(0, i)
        .some(
          (b) => x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y,
        )
    )
      throw Error("Spaces may touch but cannot overlap.");
    styles[letter(i)] = { floor, wall, name };
  });
  rooms.forEach((r, i) => {
    for (const { edge, start, width, type } of r.openings) {
      if (
        ![edge, start, width].every(Number.isInteger) ||
        edge < 0 ||
        edge > 3 ||
        width < 2 ||
        start < 0 ||
        start + width > (edge % 2 ? r.h : r.w) ||
        !["door", "glass"].includes(type)
      )
        throw Error("Fit each door or window within its wall.");
      holes[i].push([edge, start, width, type]);
      // Cut both faces of a shared partition, including partially adjacent rooms.
      const [x, y, a, b] = line(r, edge, start, width),
        other = (edge + 2) % 4;
      rooms.forEach((s, j) => {
        if (i === j) return;
        const [u, v] = line(s, other);
        if (edge % 2 ? x !== u : y !== v) return;
        const from =
          edge % 2 ? (b - v) * Math.sign(y - b) : (a - u) * Math.sign(x - a);
        const end = from + width,
          len = edge % 2 ? s.h : s.w;
        if (end <= 0 || from >= len) return;
        if (from < 0 || end > len)
          throw Error("Move the opening clear of the adjoining corner.");
        holes[j].push([other, from, width, type]);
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
    return [
      letter(i),
      r.w + " × " + r.h + " ft",
      [r.x + r.w / 2, r.y + r.h / 2],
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
  };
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
    const plan = buildLevel(level);
    for (const [id, ...rest] of plan.rooms) {
      const key = i + 1 + "." + id;
      merged.rooms.push([key, ...rest]);
      merged.styles[key] = { ...plan.styles[id], elevation: i * 10.3 };
    }
  });
  return merged;
}
