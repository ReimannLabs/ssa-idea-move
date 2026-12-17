// Labels, width and depth in feet, finish.
export const catalog = {
  bench: ["Workbench", 6, 3, "#cd9555"],
  cube: ["Four cubicles + ceiling power", 10, 9, "#477464"],
  advisor: ["Advisor U-shaped desk cubicle", 8, 8, "#52796d"],
  wall: ["Wall TV", 5, 0.45, "#254252"],
  rolling: ["Rolling TV", 5, 2, "#294c60"],
  desk: ["Student desk", 4, 2.5, "#bf844e"],
  seat: ["Chair", 1.8, 1.8, "#007956"],
  meeting: ["Team table", 7, 3.5, "#cea15f"],
  shelf: ["Supply shelves", 4, 1.5, "#856044"],
  board: ["Mobile whiteboard", 5, 1.6, "#799da1"],
  printer: ["3D printer station", 3, 2.5, "#527b90"],
  sofa: ["Lounge sofa", 6, 3, "#477c8c"],
};
// Components use local center x/z and base elevation. Both renderers use the same dimensions.
export function parts({ kind, color }) {
  const [, w, d] = catalog[kind],
    pieces = [];
  const metal = "#36444a",
    wood = "#deb881",
    light = "#eff4f0";
  const box = (c, x, y, z, a, b, h) => pieces.push({ c, x, y, z, a, b, h });
  function legs(height) {
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        box(
          metal,
          x * (w / 2 - 0.22),
          0,
          z * (d / 2 - 0.22),
          0.17,
          0.17,
          height,
        );
  }
  if (kind === "advisor") {
    // Rear and left privacy panels. Enter from the right, facing the open front.
    box(color, 0, 0, -3.9, w, 0.2, 5.42);
    box(color, -3.9, 0, 0.1, 0.2, d - 0.2, 3.42);
    box(metal, 0, 5.42, -3.9, w, 0.2, 0.08);
    box(metal, -3.9, 3.42, 0.1, 0.2, d - 0.2, 0.08);
    // Two 24-inch work surfaces joined by the left return.
    for (const z of [-2.8, 3]) {
      box(wood, 0.1, 2.35, z, 7.8, 2, 0.15);
      for (const x of [-3.5, 3.7]) box(metal, x, 0, z, 0.14, 1.7, 2.35);
    }
    box(wood, -2.8, 2.35, 0.1, 2, 3.8, 0.15);
    box(metal, -3.5, 2.15, 0.1, 0.14, 4.2, 0.2);
  } else if (kind === "wall" || kind === "rolling" || kind === "board") {
    if (kind !== "wall") {
      for (const x of [-1.6, 1.6]) {
        box(metal, x, 0.25, 0, 0.22, d, 0.16);
        box(metal, x, 0.39, 0, 0.14, 0.15, 3.1);
        for (const z of [-d * 0.4, d * 0.4])
          box("#1e292f", x, 0, z, 0.2, 0.24, 0.28);
      }
    }
    const h = kind === "wall" ? 4 : 2.9;
    box(color, 0, h, 0, w, 0.27, 2.9);
    box(
      kind === "board" ? light : "#14202b",
      0,
      h + 0.12,
      0.15,
      w - 0.24,
      0.06,
      2.66,
    );
  } else if (kind === "cube") {
    box(color, 0, 0, 0, w, 0.18, 4.4);
    box(color, 0, 0, 0, 0.18, d, 4.4);
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        box(wood, x * 2.52, 2.42, z * 1.15, 4.8, 2, 0.18);
        box(color, x * 4.8, 0, z * 1.15, 0.18, 2, 2.42);
        box(metal, x * 2.5, 1.5, z * 3, 1.5, 1.45, 0.22);
        box(metal, x * 2.5, 0, z * 3, 0.24, 0.24, 1.5);
      }
    box("#ed9c32", 0, 4.4, 0, 0.26, 0.26, 4.6);
    box("#886337", 0, 8.84, 0, 0.7, 0.7, 0.16);
  } else if (kind === "shelf") {
    for (const x of [-1, 1]) box(color, x * 1.92, 0, 0, 0.16, d, 5);
    for (let n = 0; n <= 4; n++) box(color, 0, n * 1.22, 0, w, d, 0.14);
  } else if (kind === "sofa") {
    box(color, 0, 0.22, 0, w, d, 1.22);
    box(color, 0, 1.44, -1.2, w, 0.6, 1.45);
    for (const x of [-2.75, 2.75]) box(color, x, 1.44, 0, 0.5, d, 0.8);
  } else {
    const h =
      kind === "seat" ? 1.5 : ["bench", "printer"].includes(kind) ? 3 : 2.45;
    legs(h);
    box(color, 0, h, 0, w, d, 0.2);
    if (kind === "seat") box(color, 0, h, -0.81, w, 0.15, 1.52);
    if (kind === "bench") box(wood, 0, 0.55, 0, w - 0.25, d - 0.25, 0.14);
    if (kind === "printer") {
      box(metal, 0, h + 0.2, 0, 2, 2, 2.3);
      box("#83cfe1", 0, h + 0.4, 1, 1.65, 0.05, 1.82);
      box(color, 0, h + 2.5, 0, 2, 2, 0.12);
    }
  }
  return pieces;
}
