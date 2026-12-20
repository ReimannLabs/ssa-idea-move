// Experimental equipment footprints in feet.
export const equipment = {
  wc: ["Flush toilet", 1.8, 2.6, "#f5f6ee", "Restrooms"],
  basin: ["Wash station", 3, 2, "#a8bdc3", "Restrooms"],
  stall: ["Privacy stall", 3.5, 5, "#528080", "Restrooms"],
  range: ["Four-burner range", 3, 2.5, "#9eabb3", "Kitchen"],
  fridge: ["Refrigerator", 3, 2.6, "#c0ccd0", "Kitchen"],
  prep: ["Prep sink", 5, 2.5, "#adb8bd", "Kitchen"],
  reception: ["Reception counter", 7, 3, "#b48253", "Front office"],
  mail: ["Mail sorter", 4, 1.4, "#c69563", "Front office"],
  ottoman: ["Soft ottoman", 2, 2, "#d08c4a", "Flexible seating"],
  booth: ["Reading booth", 4, 3, "#467a78", "Flexible seating"],
  rack: ["Network rack", 2, 3, "#35454c", "Technology"],
  charge: ["Laptop charging cart", 3, 2, "#738893", "Technology"],
  saw: ["Table saw", 4, 3, "#e9a338", "Workshop"],
  drill: ["Drill press", 2, 2, "#497883", "Workshop"],
  stage: ["Stage platform", 8, 4, "#675348", "Theater"],
  curtain: ["Stage curtains", 8, 1, "#943952", "Theater"],
  auditorium: ["Theater seat", 2, 2.4, "#883c4f", "Theater"],
  stairs: ["Stair flight", 4, 12, "#a09d96", "Circulation"],
  planter: ["Outdoor planter", 3, 3, "#966044", "Exterior"],
  canopy: ["Entry canopy", 10, 6, "#476767", "Exterior"],
};
export const schoolGroups = {};
for (const [key, row] of Object.entries(equipment))
  (schoolGroups[row[4]] ??= []).push(key);
export function equipmentParts({ kind: k, color: c }, box) {
  const [, w, d] = equipment[k],
    dark = "#293942",
    steel = "#94a6ac",
    white = "#f2f5f0";
  const layer = (color, y, h, a = w, b = d, z = 0) =>
    box(color, 0, y, z, a, b, h);
  const posts = (h) => {
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        box(dark, x * (w / 2 - 0.12), 0, z * (d / 2 - 0.12), 0.2, 0.2, h);
  };
  switch (k) {
    case "wc":
    case "stall": {
      if (k === "stall") {
        for (const x of [-1, 1]) box(c, x * 1.69, 0.4, 0, 0.12, 5, 5.6);
        layer(c, 0.4, 5.6, 2.8, 0.12, 2.4);
      }
      const z = k === "wc" ? 0 : -1;
      layer(white, 0, 1, 1, 1.5, z);
      layer(white, 1, 0.45, 1.6, 1.9, z + 0.3);
      layer("#9bc7d2", 1.45, 0.03, 1, 1.2, z + 0.3);
      layer(white, 0, 2.5, 1.7, 0.65, z - 0.95);
      break;
    }
    case "prep":
    case "basin":
      layer(c, 0, 2.8, w - 0.2, d - 0.2);
      layer(white, 2.8, 0.18);
      layer(steel, 2.98, 0.02, w - 0.65, d - 0.6);
      layer(dark, 3, 0.7, 0.15, 0.15, -0.85);
      layer(dark, 3.7, 0.11, 0.15, 0.7, -0.58);
      break;
    case "range":
      layer(c, 0, 3);
      layer(dark, 0.55, 1.65, 2.5, 0.05, 1.24);
      for (const x of [-0.7, 0.7])
        for (const z of [-0.6, 0.6]) box(dark, x, 3, z, 0.88, 0.88, 0.07);
      break;
    case "fridge":
      layer(c, 0, 6);
      layer(dark, 4, 0.06, 3, 0.04, 1.3);
      box(dark, -1.2, 2.1, 1.31, 0.09, 0.1, 1.6);
      break;
    case "reception":
      layer(c, 0, 3.6, w, 0.25, -1.35);
      layer("#e4c496", 3.6, 0.15, w, 1, -1);
      layer(c, 2.5, 0.16);
      for (const x of [-3.35, 3.35]) box(c, x, 0, 0, 0.2, d, 2.5);
      break;
    case "mail":
      layer(c, 0, 5, w, 0.12, -0.6);
      for (let i = 0; i <= 4; i++) box(c, i * 0.97 - 1.94, 0, 0, 0.1, d, 5);
      for (let i = 0; i <= 7; i++) layer(c, i * 0.7, 0.1);
      break;
    case "ottoman":
    case "booth":
    case "auditorium":
      layer(dark, 0, 0.38, w - 0.3, d - 0.3);
      layer(c, 0.38, 1.1);
      if (k !== "ottoman") {
        const h = k === "booth" ? 4 : 2;
        layer(c, 1.48, h, w, 0.36, -d / 2 + 0.18);
        for (const x of [-1, 1])
          box(c, x * (w / 2 - 0.14), 1.48, 0, 0.28, d, h * 0.65);
      }
      break;
    case "rack":
    case "charge": {
      const h = k === "rack" ? 6 : 3;
      layer(c, 0.22, h);
      posts(0.22);
      for (let i = 0.5; i < h; i += 0.38) {
        layer(dark, i, 0.29, w - 0.25, 0.04, d / 2);
        box("#5edb91", -0.6, i + 0.1, d / 2 + 0.03, 0.1, 0.04, 0.08);
      }
      break;
    }
    case "saw":
      posts(2.7);
      layer(c, 2.2, 0.5);
      layer(steel, 2.7, 0.18);
      layer(dark, 2.88, 0.38, 0.07, 1.2);
      box(dark, 1, 2.88, 0, 0.12, d, 0.3);
      break;
    case "drill":
      layer(dark, 0, 0.28);
      layer(steel, 0.28, 5, 0.26, 0.26, -0.75);
      layer(c, 5, 0.75, 1.2, 1.8);
      layer(steel, 3, 0.12);
      layer(dark, 4.1, 0.9, 0.11, 0.11, 0.5);
      break;
    case "stage":
      layer(dark, 0, 1.4);
      layer(c, 1.4, 0.12);
      break;
    case "curtain":
      for (let i = 0; i < 16; i++)
        box(c, -3.75 + i * 0.5, 0, i % 2 ? 0.15 : -0.15, 0.51, 0.62, 8.5);
      layer(dark, 8.5, 0.15);
      break;
    case "stairs":
      for (let i = 0; i < 15; i++)
        layer(c, 0, (i + 1) * 0.6, w, 0.8, 5.6 - i * 0.8);
      break;
    case "planter":
      layer(c, 0, 1.4);
      layer("#446644", 1.4, 1.25, 2.5, 2.5);
      layer("#638352", 2.65, 0.75, 1.8, 1.8);
      break;
    case "canopy":
      posts(8);
      layer(c, 8, 0.38);
      break;
  }
}
