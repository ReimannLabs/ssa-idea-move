// Source measurements in inches. Mobile is the existing rolling table.
export const stock = {
  mobile: 35,
  blueRound: 7,
  mesh: 26,
  meshArms: 12,
  visitor: 7,
  grayMesh: 39,
  computer: 4,
  lockable: 2,
  warehouse: 3,
  warehousePeg: 2,
  toolBase: 1,
  toolTop: 1,
  adjustable: 4,
  podium: 4,
  library: 9,
};
const black = "#242629",
  gray = "#8e979c",
  wood = "#deb881",
  steel = "#36444a";
export const specs = {
  blueRound: [
    "Blue round table",
    60,
    60,
    30,
    "#465779",
    "Wooden perimeter and four wooden legs.",
  ],
  mesh: [
    "Black mesh chair",
    20,
    21,
    37,
    black,
    "Rolling mesh chair without arms. Seat height 20″.",
  ],
  meshArms: [
    "Mesh chair with arms",
    20,
    21,
    37,
    black,
    "Black rolling mesh chair with armrests. Seat height 20″.",
  ],
  visitor: [
    "Black four-leg chair",
    20,
    20,
    37,
    black,
    "Fixed legs and a padded seat and back.",
  ],
  grayMesh: [
    "Grey mesh chair",
    18,
    20,
    35,
    "#a9adab",
    "Black seat tapers to 16″ at the back. No arms.",
  ],
  computer: [
    "Blue computer desk",
    60,
    30,
    29,
    "#50c9d6",
    "Grey edging and two cable outlets on the left.",
  ],
  lockable: [
    "Black locking cabinet",
    36,
    18,
    72,
    black,
    "Two full-height doors with a center lock.",
  ],
  warehouse: [
    "Warehouse bench",
    60,
    24,
    38,
    wood,
    "Wood worktop on a black metal frame.",
  ],
  warehousePeg: [
    "Pegboard bench",
    72,
    24,
    58,
    wood,
    "38″ worktop with a 72 × 20″ black pegboard.",
  ],
  toolBase: [
    "Under-counter drawers",
    26.5,
    18,
    33,
    "#594e48",
    "Rolling tool chest with full-width pulls.",
  ],
  toolTop: [
    "Countertop drawers",
    26.5,
    12,
    14,
    "#524b49",
    "Estimated dimensions. Select a work surface first or add with a workbench.",
  ],
  adjustable: [
    "Small grey table",
    60,
    24,
    36,
    "#e6e4da",
    "Off-white grain top with grey edging. Adjustable up to 36″.",
  ],
  podium: [
    "Black podium",
    22.5,
    16,
    42,
    black,
    "17 × 14 × 38″ body, curved work surface, 4″ rim, two shelves and lower cabinet.",
  ],
  library: [
    "Grey bookshelf",
    60,
    20.5,
    41.5,
    "#778080",
    "Double-sided shelving with two 28″ bays per side and adjustable shelves.",
  ],
};
export const ownedCatalog = Object.fromEntries(
  Object.entries(specs).map(([key, [label, w, d, , color]]) => [
    key,
    [label, w / 12, d / 12, color],
  ]),
);
export function ownedParts(o, pieces) {
  const { kind: k } = o;
  const [, w, d, h, base] = specs[k],
    c = o.color || base;
  const box = (c, x, y, z, a, b, h, round = false) =>
    pieces.push({
      c,
      x: x / 12,
      y: y / 12,
      z: z / 12,
      a: a / 12,
      b: b / 12,
      h: h / 12,
      round,
    });
  const disc = (c, x, y, z, a, h) => box(c, x, y, z, a, a, h, true);
  const signs = [-1, 1];
  const corners = (dx, dz, fn) => {
    for (const i of signs) for (const j of signs) fn(i * dx, j * dz);
  };
  if (k === "blueRound") {
    disc(wood, 0, 28, 0, 60, 1.8);
    disc(c, 0, 29.8, 0, 59.6, 0.2);
    corners(17, 17, (x, z) => box(wood, x, 0, z, 2.4, 2.4, 28));
  } else if (["mesh", "meshArms", "visitor", "grayMesh"].includes(k)) {
    const fixed = k === "visitor",
      grey = k === "grayMesh",
      seat = fixed || grey ? 18 : 20;
    const frame = grey ? gray : black;
    if (!fixed && !grey) {
      disc(steel, 0, 3, 0, 2.2, seat - 5);
      corners(8, 8, (x, z) => {
        box(steel, x / 2, 2.7, z, 9, 1.3, 1.3);
        disc(black, x, 0, z, 2.6, 2.8);
      });
      box(steel, 0, 2.7, 0, 1.6, 17, 1.3);
    } else
      corners(w / 2 - 1.6, d / 2 - 1.6, (x, z) => {
        const foot = grey ? 2.2 : 0;
        if (grey) disc(black, x, 0, z, 2.2, foot);
        disc(frame, x, foot, z, 1.1, seat - foot - 1);
      });
    if (grey)
      for (let i = 0; i < 5; i++)
        box(black, 0, seat - 2, -6.5 + i * 3.6, 16 + i * 0.5, 3.6, 2);
    else box(black, 0, seat - 2, 1, k === "meshArms" ? 17 : 20, d - 2, 2);
    const back = -d / 2 + 1;
    for (const s of signs)
      box(frame, s * (w / 2 - 1.6), seat - 2, back, 1.15, 1.2, h - seat + 2);
    if (fixed) box(c, 0, 24, back, 20, 2, 13);
    else {
      for (const y of [seat + 2, h - 1]) box(frame, 0, y, back, w - 2, 1.3, 1);
      for (let j = -7; j <= 7; j++)
        box(c, (j * (w - 4)) / 15, seat + 3, back, 0.56, 0.32, h - seat - 4);
      box(frame, 0, seat + 7, back, w - 3, 0.55, 1);
    }
    if (k === "meshArms")
      for (const s of signs) {
        box(c, s * 9, seat - 2, 0, 1.3, 1.5, 9);
        box(c, s * 9, seat + 7, 0, 2, 13, 1);
      }
  } else if (k === "computer" || k === "adjustable") {
    const top = o.height ?? h;
    corners(27, d / 2 - 2, (x, z) => {
      disc(gray, x, 0, z, 1.8, top - 1.5);
      disc(steel, x, 0, z, 2, 0.5);
    });
    box(gray, 0, top - 1.5, 0, w, d, 1.35);
    box(c, 0, top - 0.15, 0, w - 0.7, d - 0.7, 0.15);
    if (k === "computer")
      for (const z of [-3, 3]) {
        disc(steel, -24, top - 0.05, z, 3, 0.055);
        disc("#111516", -24, top, z, 2.3, 0.01);
      }
  } else if (k === "warehouse" || k === "warehousePeg") {
    corners(w / 2 - 2, 10, (x, z) => box(black, x, 0, z, 2, 2, 36));
    for (const x of signs) box(black, x * (w / 2 - 2), 5, 0, 2, 22, 2);
    box(black, 0, 6, -10, w - 2, 1, 3);
    box(black, 0, 33, 0, w - 2, 22, 3);
    box(c, 0, 36, 0, w, d, 2);
    if (k === "warehousePeg") {
      box(black, 0, 38, -11, w, 1.5, 20);
      for (let y = 40; y < 58; y += 3)
        for (let x = -34; x <= 34; x += 3)
          box("#616569", x, y, -10.2, 0.45, 0.14, 0.45);
    }
  } else if (k === "lockable") {
    box(black, 0, 0, -0.6, w, d - 1.2, h);
    for (const s of signs) box(c, 9 * s, 2, 8.3, 17.7, 1.4, 69.8);
    box(gray, 1.4, 31, 9, 0.75, 0.6, 8);
    box(steel, 1.4, 40, 9, 1, 0.6, 1);
  } else if (k === "toolBase" || k === "toolTop") {
    const foot = k === "toolBase" ? 4 : 0;
    if (foot) corners(10, 6, (x, z) => disc(black, x, 0, z, 3.8, 4));
    box(c, 0, foot, -0.5, w, d - 1, h - foot);
    const rows = foot ? 6 : 4,
      pitch = (h - foot - 1) / rows;
    for (let i = 0; i < rows; i++) {
      const y = foot + i * pitch;
      box("#393737", 0, y, d / 2 - 0.75, w - 1, 0.6, pitch - 0.12);
      box("#b6b6b3", 0, y + pitch - 0.7, d / 2 - 0.2, w - 2, 0.4, 0.52);
    }
  } else if (k === "podium") {
    for (const s of signs) box(c, 8 * s, 0, 0, 1, 14, 38);
    box(c, 0, 0, -6.5, 17, 1, 38);
    box(c, 0, 0, 6.5, 15, 1, 14);
    for (const y of [0, 14, 25]) box(c, 0, y, 0, 17, 14, 0.8);
    for (let j = -11; j <= 11; j++) {
      const depth = 15.9 - 1.7 * (j / 11) ** 2;
      box(c, j * 0.97, 37, depth / 2 - 8, 0.98, depth, 1);
    }
    box(c, 0, 38, -7.5, w, 1, 4);
    for (const s of signs) box(c, 10.75 * s, 38, -0.5, 1, 15, 4);
  } else if (k === "library") {
    for (const x of [-29.25, 0, 29.25])
      box(c, x, 0, 0, x === 0 ? 1 : 1.5, d, h);
    box(c, 0, 0, 0, w, 0.7, h);
    for (const y of [
      1,
      14 + (o.shelfShift || 0),
      27 + (o.shelfShift || 0),
      40.5,
    ])
      box(c, 0, y, 0, w, d, 1);
  }
}
