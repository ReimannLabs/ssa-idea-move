import { equipment, equipmentParts } from "./equipment.js";
import { ownedCatalog, ownedParts, specs, tripod } from "./owned.js";
// Labels, width and depth in feet, finish.
export const catalog = {
  ...equipment,
  ...ownedCatalog,
  round: ["Round table · 5 ft", 5, 5, "#d5af7a"],
  mobile: ["Grey rolling table", 6, 2.5, "#939ca1"],
  blue: ["Blue sofa", 55 / 12, 2.5, "#306298"],
  armchair: ["White lounge chair", 31 / 12, 31 / 12, "#f6f5ee"],
  low: ["Grey coffee table", 3, 3, "#80898e"],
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
export const surface = {
  blueRound: 2.5,
  computer: 29 / 12,
  warehouse: 38 / 12,
  warehousePeg: 38 / 12,
  adjustable: 3,
  mobile: 29.5 / 12,
  round: 2.5,
  bench: 3.2,
  meeting: 2.65,
  desk: 2.65,
  counter: 3,
};
export const equipmentKinds = ["x1c", "laser", "toolTop", "imac", "rodecaster"];
export const machine = (k) => equipmentKinds.includes(k);
export const extras = {
  macbook: "MacBook",
  ipad: "iPad",
  mini: "Mac mini",
  book: "Notebook",
  divider: "Divider pegboard",
};
export const paired = (k) => k === "pair" || k === "island";
export const tv = (k) => k === "wall" || k === "rolling";
export function screens(o) {
  const w = dimensions(o)[1] - 0.16,
    h = (w * 9) / 16;
  return { w, h, y: o.kind === "wall" ? 5.45 : 4.35 };
}
export const roundTable = (k) => k === "blueRound" || k === "round";
export function desktops(o) {
  const k = o.kind;
  if (paired(k)) {
    const pitch = catalog[k][1],
      count = o.count || 1;
    return Array.from({ length: count * 2 }, (_, i) => {
      const s = i % 2 ? 1 : -1,
        x = (Math.floor(i / 2) - (count - 1) / 2) * pitch;
      return k === "pair" ? [x + s * 2.5, 2.6, -1.1, 1] : [x, 2.6, s * 1.15, s];
    });
  }
  if (k === "cube")
    return [-1, 1].flatMap((x) =>
      [-1, 1].map((s) => [x * 2.52, 2.6, s * 1.15, s]),
    );
  if (k === "advisor")
    return [
      [0, 2.5, -2.8, 1],
      [0, 2.5, 3, -1],
      [-2.8, 2.5, 0.1, 1],
    ];
  if (k === "station") return [[0, 2.6, -1.1, 1]];
  if (roundTable(k))
    return [
      [0, 2.5, 1.48, 1],
      [-1.48, 2.5, 0, 1],
      [0, 2.5, -1.48, 1],
      [1.48, 2.5, 0, 1],
    ];
  if (surface[k]) return [[0, o.height ? o.height / 12 : surface[k], 0, 1]];
  return [];
}
function validDetails(o) {
  if (
    o.diagonal !== undefined &&
    (o.kind !== "wall" ||
      !Number.isInteger(o.diagonal) ||
      o.diagonal < 24 ||
      o.diagonal > 80)
  )
    return false;
  if (
    o.screen !== undefined &&
    (!tv(o.kind) ||
      typeof o.screen !== "string" ||
      (o.screen && !/^[a-f0-9-]{36}$/.test(o.screen)))
  )
    return false;
  if (
    o.count !== undefined &&
    (!paired(o.kind) ||
      !Number.isInteger(o.count) ||
      o.count < 1 ||
      o.count > 8)
  )
    return false;
  if (
    o.desks !== undefined &&
    (!Array.isArray(o.desks) ||
      o.desks.length > desktops(o).length ||
      !o.desks.every(
        (list) =>
          Array.isArray(list) &&
          list.length <= 5 &&
          new Set(list.filter((v) => v !== "mini")).size ===
            list.filter((v) => v !== "mini").length &&
          list.filter((v) => v === "mini").length <= 2 &&
          list.every(
            (k) =>
              typeof k === "string" &&
              Object.hasOwn(extras, k) &&
              (k !== "divider" || paired(o.kind) || o.kind === "cube"),
          ),
      ))
  )
    return false;
  return true;
}
export const chairKinds = ["seat", "mesh", "meshArms", "grayMesh", "visitor"];
export const dividable = (k) =>
  ["round", "blueRound", "mobile", "adjustable"].includes(k);
export function capacity(o) {
  if (o.kind === "advisor") return 1;
  if (["round", "blueRound"].includes(o.kind)) return 4;
  if (!surface[o.kind]) return 0;
  const sides = ["mobile", "meeting", "adjustable"].includes(o.kind) ? 2 : 1;
  return Math.min(12, Math.floor(dimensions(o)[1] / 2) * sides);
}
export function role(o) {
  return o.role || (o.kind === "advisor" ? "advisor" : "student");
}
export function seatCount(o) {
  if (paired(o.kind)) return 2 * (o.count || 1);
  if (o.kind === "cube") return 4;
  if (o.kind === "station") return 1;
  return (
    o.seats?.length ??
    (["desk", "computer", "advisor"].includes(o.kind) ? 1 : 0)
  );
}
export function seatTotals(objects) {
  const totals = { student: 0, advisor: 0, flex: 0 },
    seen = new Set();
  for (const o of objects) {
    if (!desktops(o).length) continue;
    if (o.seatGroup) {
      if (seen.has(o.seatGroup)) continue;
      seen.add(o.seatGroup);
      totals[role(o)]++;
    } else totals[role(o)] += seatCount(o);
  }
  return totals;
}
function seating(o, pieces, box) {
  const [_, w, d] = dimensions(o),
    round = ["round", "blueRound"].includes(o.kind);
  const two = ["mobile", "adjustable", "meeting"].includes(o.kind);
  const perSide = two ? capacity(o) / 2 : capacity(o);
  const height = o.height ? o.height / 12 : surface[o.kind];
  const n = o.seats?.length || 0;
  const columns = Math.min(
    perSide,
    Math.max(2, n, o.desks?.[0]?.filter((k) => k === "mini").length || 0),
  );
  if (o.partitions) {
    if (round) {
      for (const yaw of [45, -45])
        pieces.push({
          x: 0,
          z: 0,
          y: height,
          a: 4.9,
          b: 0.065,
          h: 1.3,
          c: "#5d7372",
          yaw,
        });
    } else {
      for (let i = 1; i < columns; i++)
        box("#5d7372", w * (i / columns - 0.5), height, 0, 0.07, d - 0.1, 1.3);
      if (n > perSide) box("#5d7372", 0, height, 0, w - 0.1, 0.07, 1.3);
    }
  }
  o.seats?.forEach((kind, i) => {
    const side = i >= perSide ? -1 : 1;
    const count = o.partitions
      ? columns
      : Math.min(perSide, n - (side < 0 ? perSide : 0));
    const theta = round ? (Math.PI * i) / 2 : side < 0 ? Math.PI : 0;
    const cs = Math.cos(theta),
      sn = Math.sin(theta);
    const x = round
      ? -sn * 2.88
      : o.kind === "advisor"
        ? 0
        : w * (((i % perSide) + 0.5) / count - 0.5);
    const z = round
      ? cs * 2.88
      : o.kind === "advisor"
        ? -1
        : side * (d / 2 + 0.44);
    for (const part of parts({ kind, color: catalog[kind][3] })) {
      pieces.push({
        ...part,
        x: x - cs * part.x + sn * part.z,
        z: z - sn * part.x - cs * part.z,
        a: Math.abs(sn) > 0.5 ? part.b : part.a,
        b: Math.abs(sn) > 0.5 ? part.a : part.b,
      });
    }
  });
}
const widths = {
  mini: 2.25,
  book: 0.73,
  macbook: 1.18,
  ipad: 0.68,
  divider: 0,
};
export function fits(o, slot, devices) {
  const k = o.kind;
  if (roundTable(k)) {
    if (o.gear?.length && devices.length) return false;
    // Older plain tables could hold a single centered Mac mini setup.
    if (
      devices.includes("mini") ||
      o.desks?.some((d, i) => i !== slot && d.includes("mini"))
    ) {
      return (
        k === "round" &&
        !o.partitions &&
        slot === 0 &&
        !o.desks?.slice(1).some((d) => d.length) &&
        devices.reduce((n, v) => n + widths[v], 0) <= 3.8
      );
    }
    return (
      devices.every((v) => ["macbook", "ipad", "book"].includes(v)) &&
      new Set(devices).size === devices.length
    );
  }
  const width =
    paired(k) || k === "station" || k === "cube"
      ? 4.5
      : k === "advisor"
        ? slot === 2
          ? 3.6
          : 7
        : dimensions(o)[1];
  const room = devices.reduce((sum, d) => sum + widths[d], 0);
  if (o.gear?.length && room > 0) return false;
  if (o.partitions) {
    const columns = Math.min(
      capacity(o) / 2,
      Math.max(2, o.seats?.length || 0),
    );
    return (
      devices.filter((v) => v !== "divider").length <= columns &&
      devices.every((v) => widths[v] <= width / columns - 0.07)
    );
  }
  return room <= width + 0.00001;
}
export function displayKeys(o) {
  const keys = tv(o.kind) ? ["tv"] : [];
  o.gear?.forEach((k, i) => {
    if (k === "imac") keys.push("imac-" + i);
  });
  o.desks?.forEach((items, i) => {
    let n = 0;
    for (const k of items) {
      if (k === "mini") keys.push(i + "-mini-" + n++);
      if (k === "macbook") keys.push(i + "-macbook");
    }
  });
  return keys;
}
export function screenIds(o) {
  return [
    o.screen,
    ...Object.values(o.displays || {}).map((d) => d.image),
  ].filter(Boolean);
}
function furnishDesks(o, pieces) {
  const tops = desktops(o);
  o.desks?.forEach((devices, i) => {
    const [x, y, z, s] = tops[i];
    const circular = roundTable(o.kind);
    const quarter =
      circular &&
      (o.partitions ||
        o.seats?.length > 1 ||
        o.desks.some((d, j) => j !== i && d.length));
    let radial = 0;
    const yaw = roundTable(o.kind)
      ? i * 90
      : o.kind === "advisor" && i === 2
        ? -90
        : s < 0
          ? 180
          : 0;
    const cs = Math.round(Math.cos((yaw * Math.PI) / 180)),
      sn = Math.round(Math.sin((yaw * Math.PI) / 180));
    const put = (c, u, h, v, a, b, t, face) =>
      pieces.push({
        c,
        x: x + cs * u - sn * (v + radial),
        y: y + h,
        z: z + sn * u + cs * (v + radial),
        a: sn ? b : a,
        b: sn ? a : b,
        h: t,
        face,
        facing: yaw,
      });
    let left = -devices.reduce((sum, k) => sum + widths[k], 0) / 2,
      mini = 0,
      index = 0;
    for (const k of devices) {
      let p = left + widths[k] / 2;
      left += widths[k];
      if (o.partitions && !roundTable(o.kind)) {
        const cols = Math.min(
          capacity(o) / 2,
          Math.max(2, o.seats?.length || 0),
        );
        p = dimensions(o)[1] * ((index++ + 0.5) / cols - 0.5);
      }
      if (circular) {
        // Fit the 90-degree wedge by moving the laptop inward and placing
        // the two smaller items side by side near the rim.
        radial = devices.includes("mini") ? -1.48 : 0;
        if (quarter && devices.length === 3) {
          p = k === "macbook" ? 0 : k === "book" ? -0.36 : 0.36;
          radial = k === "macbook" ? -0.46 : k === "ipad" ? 0.27 : 0.42;
        } else if (quarter) {
          radial = k === "ipad" ? -0.04 : 0.11;
        }
      }
      if (k === "macbook") {
        put("#b6bfc4", p, 0, 0, 1.12, 0.76, 0.05);
        put("#26343f", p, 0.05, -0.36, 1.12, 0.05, 0.72);
        put("#699cbf", p, 0.09, -0.328, 1.04, 0.02, 0.63, i + "-macbook");
        put("#5a636a", p, 0.05, -0.08, 0.94, 0.39, 0.012);
      } else if (k === "ipad") {
        put("#26343f", p, 0, 0.15, 0.61, 0.85, 0.04);
        put("#86bdd1", p, 0.04, 0.15, 0.54, 0.78, 0.012);
      } else if (k === "mini") {
        const mw = (27 * 16) / Math.hypot(16, 9) / 12,
          mh = (mw * 9) / 16;
        put("#b1bcc2", p - 0.68, 0, -0.48, 0.5, 0.5, 0.17);
        put("#364348", p - 0.68, 0.04, -0.22, 0.29, 0.025, 0.045);
        put("#a2aaac", p, 0, -0.45, 0.64, 0.47, 0.05);
        put("#838c90", p, 0.04, -0.53, 0.2, 0.12, 0.72);
        put("#20282f", p, 0.37, -0.43, mw + 0.07, 0.11, mh + 0.07);
        put("#557f99", p, 0.405, -0.37, mw, 0.02, mh, i + "-mini-" + mini++);
        put("#b9c3c9", p - 0.19, 0, 0.4, 1.48, 0.47, 0.045);
        for (let r = 0; r < 5; r++)
          for (const [dx, w] of [
            [-0.4, 0.93],
            [0.18, 0.17],
            [0.43, 0.25],
          ])
            put("#f6f7f8", p + dx, 0.045, 0.23 + r * 0.08, w, 0.06, 0.013);
        put("#f1f3f4", p + 0.82, 0, 0.4, 0.2, 0.36, 0.105);
      } else if (k === "book") {
        put("#b77539", p, 0, 0, 0.68, 0.92, 0.09);
        put("#fffbee", p, 0.09, 0, 0.59, 0.87, 0.01);
      } else {
        const side = o.kind === "pair",
          u = side ? (i % 2 ? -2.35 : 2.35) : 0;
        put(
          "#273538",
          u,
          0.08,
          side ? 0 : -0.98,
          side ? 0.12 : 3.8,
          side ? 1.9 : 0.12,
          1.5,
        );
        for (let j = -3; j <= 3; j++)
          for (let l = 0; l < 3; l++)
            put(
              "#a1aeaf",
              side ? u - Math.sign(u) * 0.07 : j * 0.49,
              0.35 + l * 0.45,
              side ? j * 0.25 : -0.91,
              0.04,
              0.04,
              0.06,
            );
      }
    }
  });
}
export function dimensions(o) {
  const [label, w, d] = catalog[o.kind];
  if (paired(o.kind)) return [label, w * (o.count || 1), d];
  if (o.kind === "wall" && o.diagonal)
    return [label, (o.diagonal * 16) / Math.hypot(16, 9) / 12 + 0.16, d];
  return [label, o.width ?? w, d];
}
export function usedWidth(gear) {
  return gear.reduce(
    (total, k, i) => total + catalog[k][1] + (i ? 0.15 : 0),
    0,
  );
}
export function validOptions(o) {
  if (o.gear !== undefined && !Array.isArray(o.gear)) return false;
  if (
    o.height !== undefined &&
    (!Number.isInteger(o.height) ||
      (tripod(o.kind)
        ? o.height < 48 || o.height > 96
        : o.kind !== "adjustable" || o.height < 24 || o.height > 36))
  )
    return false;
  if (
    o.shelfShift !== undefined &&
    (o.kind !== "library" ||
      !Number.isInteger(o.shelfShift) ||
      Math.abs(o.shelfShift) > 5)
  )
    return false;
  if (!validDetails(o)) return false;
  if (
    o.seats !== undefined &&
    (!Array.isArray(o.seats) ||
      !capacity(o) ||
      o.seats.length > capacity(o) ||
      !o.seats.every((k) => chairKinds.includes(k)))
  )
    return false;
  if (
    o.role !== undefined &&
    (!desktops(o).length || !["advisor", "student", "flex"].includes(o.role))
  )
    return false;
  if (
    o.seatGroup !== undefined &&
    (!desktops(o).length ||
      typeof o.seatGroup !== "string" ||
      !/^[a-f0-9-]{36}$/.test(o.seatGroup))
  )
    return false;
  if (
    o.partitions !== undefined &&
    (!dividable(o.kind) || typeof o.partitions !== "boolean")
  )
    return false;
  if (
    o.desks?.some(
      (items, i) =>
        (items.filter((v) => v === "mini").length > 1 ||
          o.partitions ||
          (roundTable(o.kind) &&
            o.desks.slice(1).some((d) => d.length) &&
            items.length)) &&
        !fits(o, i, items),
    )
  )
    return false;
  if (
    o.displays !== undefined &&
    (!o.displays ||
      typeof o.displays !== "object" ||
      Array.isArray(o.displays) ||
      !Object.entries(o.displays).every(
        ([key, v]) =>
          displayKeys(o).includes(key) &&
          v &&
          typeof v.image === "string" &&
          /^[a-f0-9-]{36}$/.test(v.image) &&
          ["fit", "fill", "stretch"].includes(v.mode) &&
          Object.keys(v).length === 2,
      ))
  )
    return false;
  const range = spans[o.kind];
  if (
    o.width !== undefined &&
    (!range ||
      !(o.kind === "counter"
        ? Number.isFinite(o.width)
        : Number.isInteger(o.width)) ||
      o.width < range[0] ||
      o.width > (o.kind === "counter" ? 360 : range[1]))
  )
    return false;
  if (machine(o.kind)) return false;
  if (o.kind === "peg" && !["#232627", "#ffffff"].includes(o.color))
    return false;
  if (o.gear === undefined) return o.offset === undefined;
  if (!surface[o.kind] || o.gear.length > 16 || !o.gear.every(machine))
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
  if (Object.hasOwn(equipment, kind)) equipmentParts(o, box);
  else if (Object.hasOwn(specs, kind)) ownedParts(o, pieces);
  else if (paired(kind) && o.count > 1) {
    const pitch = catalog[kind][1];
    for (let j = 0; j < o.count; j++) {
      const shift = (j - (o.count - 1) / 2) * pitch;
      for (const p of parts({ kind, color }))
        pieces.push({ ...p, x: p.x + shift });
      if (kind === "pair" && j)
        box(color, shift - pitch / 2, 0, 0, 0.16, d, 4.4);
    }
  } else if (kind === "round" || kind === "low") {
    const height = kind === "round" ? 2.5 : 16 / 12;
    const disc = (c, y, diam, h) =>
      pieces.push({ c, x: 0, y, z: 0, a: diam, b: diam, h, round: true });
    disc(color, height - 0.14, w, 0.14);
    disc(metal, 0, w * 0.52, 0.1);
    disc(metal, 0.1, 0.34, height - 0.24);
  } else if (kind === "mobile") {
    const height = 29.5 / 12;
    box(color, 0, height - 0.14, 0, w, d, 0.14);
    for (const x of [-2.6, 2.6]) {
      box(metal, x, 0.29, 0, 0.15, 2.25, 0.13);
      box(metal, x, 0.42, 0, 0.19, 0.28, height - 0.56);
      for (const z of [-1, 1]) box("#20272c", x, 0, z, 0.22, 0.29, 0.29);
    }
  } else if (kind === "blue" || kind === "armchair") {
    box(color, 0, 0.18, 0, w, d, 1);
    box(color, 0, 1.18, -d / 2 + 0.26, w, 0.52, 1.32);
    for (const side of [-1, 1])
      box(color, side * (w / 2 - 0.18), 1.18, 0.26, 0.36, d - 0.52, 0.78);
    const n = kind === "blue" ? 2 : 1;
    for (let i = 0; i < n; i++)
      box(
        color,
        ((i - (n - 1) / 2) * (w - 0.72)) / n,
        1.18,
        0.26,
        (w - 0.72) / n - 0.035,
        d - 0.54,
        0.25,
      );
  } else if (kind === "x1c") {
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
    if (tv(kind)) {
      const screen = screens(o);
      box(
        color,
        0,
        screen.y - screen.h / 2 - 0.08,
        0,
        w,
        0.27,
        screen.h + 0.16,
      );
      box(
        "#14202b",
        0,
        screen.y - screen.h / 2,
        0.15,
        screen.w,
        0.06,
        screen.h,
      );
      if (kind === "wall")
        box(metal, 0, screen.y - 0.3, -0.18, w * 0.4, 0.09, 0.6);
      return pieces;
    }
    const h = 2.9;
    box(color, 0, h, 0, w, 0.27, 2.9);
    box(light, 0, h + 0.12, 0.15, w - 0.24, 0.06, 2.66);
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
  seating(o, pieces, box);
  furnishDesks(o, pieces);
  if (o.gear?.length) {
    let left = (o.offset || 0) - usedWidth(o.gear) / 2;
    for (const [index, k] of o.gear.entries()) {
      const [, width, , finish] = catalog[k];
      for (const p of parts({ kind: k, color: finish }))
        pieces.push({
          ...p,
          ...(p.face ? { face: "imac-" + index } : {}),
          x: p.x + left + width / 2,
          y: p.y + (o.height ? o.height / 12 : surface[kind]),
        });
      left += width + 0.15;
    }
  }
  return pieces;
}

export function inventory(objects) {
  const counts = {};
  let total = 0;
  function count(k, n = 1) {
    counts[k] = (counts[k] || 0) + n;
    total += n;
  }
  for (const o of objects) {
    const units = paired(o.kind) ? o.count || 1 : 1;
    count(o.kind, units);
    for (const seat of o.seats || []) count(seat);
    for (const k of o.gear || []) count(k);
    for (const desk of o.desks || []) for (const k of desk) count(k);
  }
  return { counts, total, stations: seatTotals(objects).student };
}

export const categories = {
  "Desks & cubicles": [
    "computer",
    "desk",
    "station",
    "advisor",
    "pair",
    "island",
    "cube",
  ],
  "Tables & counters": [
    "blueRound",
    "adjustable",
    "warehouse",
    "warehousePeg",
    "round",
    "mobile",
    "low",
    "meeting",
    "counter",
    "bench",
  ],
  Seating: [
    "mesh",
    "meshArms",
    "visitor",
    "grayMesh",
    "seat",
    "blue",
    "armchair",
    "sofa",
  ],
  Storage: [
    "lockable",
    "toolBase",
    "toolTop",
    "library",
    "shelf",
    "drawers",
    "cupboard",
    "locker",
    "bins",
    "peg",
  ],
  "Displays & boards": ["podium", "wall", "rolling", "board"],
  "Maker equipment": ["x1c", "laser"],
  "Music & media": ["arius", "imac", "rodecaster", "rgbPanel", "softbox"],
};
