// Source measurements in inches. Mobile is the existing rolling table.
export const stock = {
  x1c: 1,
  laser: 1,
  imac: 2,
  rodecaster: 1,
  rgbPanel: 1,
  softbox: 2,
  mobile: 35,
  blueRound: 7,
  mesh: 26,
  meshArms: 12,
  visitor: 7,
  grayMesh: 39,
  computer: 4,
  lockable: 3,
  warehouse: 3,
  warehousePeg: 2,
  toolBase: 1,
  toolTop: 1,
  adjustable: 6,
  podium: 4,
  library: 9,
};
// Store quotes in cents so a plan total never accumulates rounding error.
export const prices = { arius: 110000 };
export function additionalCosts(counts) {
  const lines = Object.entries(prices)
    .map(([kind, unit]) => {
      const quantity = Math.max(0, (counts[kind] || 0) - (stock[kind] || 0));
      return { kind, quantity, unit, subtotal: unit * quantity };
    })
    .filter((row) => row.quantity);
  return { lines, total: lines.reduce((n, row) => n + row.subtotal, 0) };
}
export const tripod = (k) => k === "rgbPanel" || k === "softbox";
const black = "#242629",
  gray = "#8e979c",
  wood = "#deb881",
  steel = "#36444a";
export const specs = {
  arius: [
    "Yamaha Arius 88-key digital piano",
    54,
    17,
    38,
    "#322f30",
    "Weighted upright digital piano with the music stand raised.",
  ],
  imac: [
    "27″ iMac",
    25.6,
    8,
    20.3,
    "#bbc2c7",
    "Select a work surface first or add with a desk.",
  ],
  rodecaster: [
    "RØDECaster Pro",
    350 / 25.4,
    275 / 25.4,
    82 / 25.4,
    "#252a31",
    "350 × 275 × 82 mm podcast console. Select a work surface or add with a desk.",
  ],
  rgbPanel: [
    "NEEWER RGB LED panel",
    26,
    26,
    66,
    "#24292e",
    "9.14 × 7.89 × 1.97″ panel with an adjustable tripod. Stand dimensions estimated.",
  ],
  softbox: [
    "NEEWER softbox light",
    26,
    26,
    72,
    "#24272b",
    "25.6″ softbox with estimated lamp and adjustable tripod.",
  ],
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
  if (k === "arius") {
    // 52 natural keys and 36 sharps, from A0 through C8.
    for (const x of [-26.45, 26.45]) {
      box(c, x, 0.8, 0, 1.1, 15.8, 26.7);
      box(black, x, 0, 0, 1.1, 17, 0.8);
    }
    box(c, 0, 9, -6, 52, 0.85, 17);
    box(c, 0, 1, -4, 52, 3, 3);
    for (const x of [-2, 0, 2]) box("#bd994d", x, 1.3, -1.5, 1.15, 4, 0.52);
    box(c, 0, 26, 0, 54, 17, 2);
    box(c, 0, 28, -3.6, 54, 9.8, 3);
    box(black, 0, 31, -6.7, 23, 0.55, 7);
    box("#484544", 0, 31, -5.6, 23, 2, 0.5);
    box("#a53c34", 0, 28.5, 1.4, 49, 0.2, 0.2);
    for (let i = 0; i < 52; i++) {
      const x = (i - 25.5) * 0.94;
      box("#f7f5ed", x, 28, 4.95, 0.91, 6.8, 0.55);
      if (i < 51 && ![1, 4].includes(i % 7))
        box("#101317", x + 0.47, 28.55, 3.65, 0.51, 4.15, 0.48);
    }
    for (const x of [-25.7, 25.7]) box(c, x, 28, 4.8, 2.5, 7.4, 1.25);
    for (let i = 0; i < 5; i++)
      box("#999d99", -25.7, 29.25, 2 + i, 0.7, 0.34, 0.04);
  } else if (k === "imac") {
    box(c, 0, 0, 0, 8, 8, 0.3);
    box(c, 0, 0.3, -2, 4, 0.6, 9);
    box(c, 0, 3, -0.6, 25.6, 1.3, 17.3);
    box("#141c20", 0, 5, 0.1, 25.6, 0.12, 15.3);
    box("#3679a3", 0, 6, 0.18, 23.5, 0.08, 13.22);
    Object.assign(pieces.at(-1), { face: "imac", facing: 0 });
    box("#353e43", 0, 3.78, 0.09, 0.56, 0.1, 0.6);
  } else if (k === "rodecaster") {
    box("#26282b", 0, 0, 0, w, d, h - 0.53);
    box("#404347", 0, h - 0.53, 0, w - 0.2, d - 0.2, 0.08);
    for (let i = 0; i < 8; i++) {
      const x = -6 + i * 1.03;
      box("#090e10", x, h - 0.45, 1.35, 0.16, 4.65, 0.1);
      box("#c9ced2", x, h - 0.35, 0.2 + (i % 4) * 0.78, 0.77, 0.4, 0.28);
      for (let j = 0; j < 2; j++)
        box(
          j ? "#f19765" : "#8cd5db",
          x,
          h - 0.45,
          4 + j * 0.65,
          0.54,
          0.45,
          0.11,
        );
      disc("#121719", x, h - 0.45, -2.1, 0.66, 0.45);
    }
    box("#0e1216", -2, h - 0.45, -4, 5, 2.1, 0.17);
    box("#4a8995", -2, h - 0.28, -4, 4.7, 1.8, 0.05);
    const pads = [
      "#d8619c",
      "#349dc4",
      "#fac564",
      "#96c75b",
      "#9472c7",
      "#de6a4b",
      "#5acaab",
      "#67b5dc",
    ];
    pads.forEach((color, i) =>
      box(
        color,
        3.26 + (i % 2) * 1.7,
        h - 0.45,
        -0.3 + Math.floor(i / 2) * 1.39,
        1.48,
        1.16,
        0.22,
      ),
    );
    for (let i = 0; i < 3; i++)
      disc("#14191d", 2.6 + 1.4 * i, h - 0.45, -3.75, 1, 0.45);
  } else if (k === "rgbPanel" || k === "softbox") {
    const soft = k === "softbox",
      height = o.height ?? h,
      top = height - (soft ? 25.6 : 7.89);
    for (const yaw of [0, 120, 240]) {
      const a = (yaw * Math.PI) / 180;
      box(black, -6 * Math.sin(a), 0, 6 * Math.cos(a), 0.82, 12, 14);
      Object.assign(pieces.at(-1), { yaw, brace: true });
      disc("#101619", -12 * Math.sin(a), 0, 12 * Math.cos(a), 1.35, 0.8);
    }
    disc(black, 0, 3, 0, 1.4, top * 0.6);
    disc("#444c51", 0, top * 0.6, 0, 0.94, top * 0.4 + 1);
    for (const y of [12, top * 0.6, top - 1])
      disc("#171b1d", 0, y, 0, 1.95, 1.25);
    if (soft) {
      const mid = top + 12.8;
      box(c, 0, top - 1, -2, 1.3, 5, 14);
      box(black, 0, mid - 3, -10, 7, 5.6, 6);
      // Octagonal softbox, tapering toward the lamp.
      for (let i = 0; i < 16; i++) {
        const r = 3.8 + (9 * i) / 15;
        const z = -6.5 + i * 1.2;
        box(c, 0, mid - r, z, r * 1.1, 1.22, 2 * r);
        box(c, 0, mid - r * 0.55, z, r * 2, 1.22, 1.1 * r);
        box(c, 0, mid - r * 0.83, z, r * 1.66, 1.22, r * 1.66);
      }
      for (let i = -6; i <= 6; i++) {
        const half = Math.min(12.25, 17.5 - 2 * Math.abs(i));
        box("#f5f2e7", 0, mid + 1.9 * i - 0.94, 12.4, half * 2, 0.25, 1.88);
      }
    } else {
      box(c, 0, top, 0, 9.14, 1.72, 7.89);
      for (let i = 0; i < 7; i++)
        box(
          [
            "#795ed7",
            "#616fe0",
            "#47bfdc",
            "#5cd7a5",
            "#e8df77",
            "#fa9979",
            "#e978ac",
          ][i],
          (i - 3) * 1.2,
          top + 0.4,
          0.922,
          1.2,
          0.105,
          7.09,
        );
      box(black, 0, top, -0.922, 5, 0.12, 4);
    }
  } else if (k === "blueRound") {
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
