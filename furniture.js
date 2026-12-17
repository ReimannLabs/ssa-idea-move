// Labels, width and depth in feet, finish.
export const catalog = {
  bench: ["Workbench", 6, 3, "#cd9555"],
  x1c: ["Bambu Lab X1 Carbon (X1C) 3D printer", 1.28, 1.28, "#bec8cb"],
  laser: ["Glowforge Plus HD laser engraver", 3.17, 1.73, "#e6e8e7"],
  peg: ["Wall pegboard", 4, 0.16, "#232627"],
  counter: ["Wall counter", 6, 2, "#bd9363"],
  pair: ["Two cubicles · wall", 10, 4.5, "#477464"],
  island: ["Two cubicles · center", 5, 9, "#477464"],
  station: ["Student desk with chair and filing cabinet", 5, 4.5, "#58756e"],
  drawers: ["Low drawer cabinet", 2, 2, "#56767c"],
  cupboard: ["Wide storage cabinet", 4, 2, "#718a86"],
  locker: ["Tall storage cabinet", 3, 2, "#44635a"],
  bins: ["Open storage cubbies", 5, 1.5, "#af8657"],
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
export const spans = { bench: [3, 24], peg: [2, 16], counter: [2, 24] };
export const surface = { bench: 3.2, meeting: 2.65, desk: 2.65, counter: 3 };
export const machine = (k) => k === "laser" || k === "x1c";
export function dimensions(o) {
  const [label, w, d] = catalog[o.kind];
  return [label, o.width ?? w, d];
}
export function usedWidth(gear) {
  return gear.reduce(
    (total, k, i) => total + catalog[k][1] + (i ? 0.15 : 0),
    0,
  );
}
export function validOptions(o) {
  const range = spans[o.kind];
  if (
    o.width !== undefined &&
    (!range ||
      !Number.isInteger(o.width) ||
      o.width < range[0] ||
      o.width > range[1])
  )
    return false;
  if (machine(o.kind)) return false;
  if (o.kind === "peg" && !["#232627", "#ffffff"].includes(o.color))
    return false;
  if (o.gear === undefined) return o.offset === undefined;
  if (
    !surface[o.kind] ||
    !Array.isArray(o.gear) ||
    o.gear.length > 16 ||
    !o.gear.every(machine)
  )
    return false;
  const width = dimensions(o)[1],
    offset = o.offset === undefined ? 0 : o.offset;
  return (
    Number.isFinite(offset) &&
    usedWidth(o.gear) + 2 * Math.abs(offset) <= width + 1e-6
  );
}
// Components use local center x/z and base elevation. Both renderers use the same dimensions.
export function parts(o) {
  const { kind, color } = o;
  const [, w, d] = dimensions(o),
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
  if (kind === "x1c") {
    box(color, 0, 0, 0, w, d, 1.5);
    box(metal, 0, 0.08, 0.64, 1.16, 0.02, 1.28);
    box("#56828c", 0, 0.18, 0.655, 0.98, 0.01, 1.04);
    box(metal, 0, 1.5, 0, 1.13, 1.1, 0.04);
    box("#15323e", -0.33, 1.34, 0.67, 0.5, 0.08, 0.23);
    box(light, 0.42, 0.68, 0.68, 0.05, 0.05, 0.38);
  } else if (kind === "laser") {
    box(metal, 0, 0, 0, w, d, 0.13);
    box(color, 0, 0.13, 0, w, d, 0.56);
    box("#213d47", -0.08, 0.69, 0, 2.46, 1.6, 0.025);
    box("#56828c", -0.08, 0.715, 0, 2.32, 1.46, 0.01);
    box("#48baa3", 1.36, 0.69, 0.52, 0.15, 0.15, 0.04);
  } else if (kind === "peg") {
    box(color, 0, 3.5, -0.02, w, 0.12, 3);
    const holes = color === "#ffffff" ? "#788284" : "#949b99";
    for (let x = -w / 2 + 0.25; x < w / 2; x += 0.5)
      for (let y = 3.75; y < 6.5; y += 0.5)
        box(holes, x, y, 0.05, 0.075, 0.02, 0.075);
  } else if (kind === "counter") {
    box(color, 0, 2.84, 0, w, d, 0.16);
    for (let i = 0, n = Math.ceil(w / 3); i <= n; i++) {
      const x = (w - 0.3) * (i / n - 0.5);
      box(metal, x, 1.96, -0.92, 0.1, 0.16, 0.88);
      box(metal, x, 2.72, -0.15, 0.1, 1.6, 0.12);
    }
  } else if (["pair", "island", "station"].includes(kind)) {
    function workstation(x, sign) {
      const z = sign * 1.15;
      box(wood, x, 2.42, z, 4.8, 2, 0.18);
      for (const side of [-1, 1])
        box(metal, x + side * 2.25, 0, z, 0.12, 1.85, 2.42);
      box(color, x, 1.48, sign * 3, 1.5, 1.45, 0.19);
      box(color, x, 1.58, sign * 3.72, 1.5, 0.12, 1.48);
      box(metal, x, 0, sign * 3, 0.2, 0.2, 1.48);
      box(metal, x, 0, sign * 3, 1.32, 1.32, 0.1);
    }
    if (kind === "pair") {
      box(color, 0, 0, d / 2, 0.16, d, 4.4);
      for (const x of [-2.5, 2.5]) workstation(x, 1);
    } else if (kind === "island") {
      box(color, 0, 0, 0, w, 0.18, 4.4);
      for (const s of [-1, 1]) workstation(0, s);
      box("#ed9c32", 0, 4.4, 0, 0.2, 0.2, 4.6);
    } else {
      workstation(0, 1);
      box(color, 1.52, 0, 1.15, 1.26, 1.84, 2.36);
      for (const y of [0.1, 1.2]) {
        box(light, 1.52, y, 2.09, 1.18, 0.04, 1.04);
        box(metal, 1.52, y + 0.8, 2.14, 0.47, 0.06, 0.07);
      }
    }
    if (kind !== "island") for (const p of pieces) p.z -= d / 2;
  } else if (kind === "bins") {
    box(color, 0, 0, -0.7, w, 0.1, 4);
    for (let i = 0; i <= 4; i++) box(color, (i - 2) * 1.22, 0, 0, 0.12, d, 4);
    for (let i = 0; i <= 3; i++) box(color, 0, i * 1.29, 0, w, d, 0.13);
  } else if (["drawers", "cupboard", "locker"].includes(kind)) {
    const h = { drawers: 2.5, cupboard: 3.5, locker: 6.5 }[kind];
    box(color, 0, 0, -0.1, w, d - 0.2, h);
    const cols = kind === "drawers" ? 1 : 2,
      rows = cols === 1 ? 3 : 1;
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const x = ((i - (cols - 1) / 2) * w) / cols;
        box(
          color,
          x,
          (j * h) / rows + 0.04,
          0.86,
          w / cols - 0.06,
          0.12,
          h / rows - 0.08,
        );
        box(
          metal,
          cols === 1 ? 0 : Math.sign(x) * 0.16,
          ((j + 0.55) * h) / rows,
          0.96,
          cols === 1 ? 0.6 : 0.07,
          0.08,
          cols === 1 ? 0.07 : 0.48,
        );
      }
  } else if (kind === "advisor") {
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
    if (kind === "bench") {
      const bays = Math.ceil(w / 6);
      for (let i = 1; i < bays; i++)
        for (const side of [-1, 1])
          box(
            metal,
            w * (i / bays - 0.5),
            0,
            side * (d / 2 - 0.22),
            0.17,
            0.17,
            h,
          );
    }
    box(color, 0, h, 0, w, d, 0.2);
    if (kind === "seat") box(color, 0, h, -0.81, w, 0.15, 1.52);
    if (kind === "bench") box(wood, 0, 0.55, 0, w - 0.25, d - 0.25, 0.14);
    if (kind === "printer") {
      box(metal, 0, h + 0.2, 0, 2, 2, 2.3);
      box("#83cfe1", 0, h + 0.4, 1, 1.65, 0.05, 1.82);
      box(color, 0, h + 2.5, 0, 2, 2, 0.12);
    }
  }
  if (o.gear?.length) {
    let left = (o.offset || 0) - usedWidth(o.gear) / 2;
    for (const k of o.gear) {
      const [, width, , finish] = catalog[k];
      for (const p of parts({ kind: k, color: finish }))
        pieces.push({
          ...p,
          x: p.x + left + width / 2,
          y: p.y + surface[kind],
        });
      left += width + 0.15;
    }
  }
  return pieces;
}
