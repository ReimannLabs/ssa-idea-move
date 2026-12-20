import { schoolGroups, equipment } from "./equipment.js";
import React, { useState, useEffect, useRef } from "react";
import { stock, specs, prices } from "./owned.js";
import { catalog, parts, inventory } from "./furniture.js";
import { Fa } from "./Icons.jsx";
const notes = {
  round: "Five-foot round table for group work.",
  low: "Three-foot round grey table, 16 inches high.",
  mobile: "Grey rolling table · 72 × 30 × 29½ inches.",
  blue: "Blue sofa · 55 × 30 × 30 inches.",
  armchair: "White lounge chair · 31 × 31 × 30 inches.",
  bench:
    "Extend from 3 to 24 ft. Support posts repeat at intervals of up to 6 ft.",
  x1c: "Fits on a selected desk, counter, table or bench. Otherwise adds a workbench.",
  laser:
    "Fits on a selected desk, counter, table or bench. Otherwise adds a workbench.",
  peg: "Black or white wall panel above counter height. Expand from 2 to 16 ft.",
  counter: "Wall-mounted worktop with brackets. Expand from 2 to 24 ft.",
  pair: "Side-by-side desks with chairs and a shared divider against a wall.",
  island:
    "Facing desks with chairs, a privacy divider and a ceiling power drop.",
  station: "Cubicle-size desktop with a chair and two-drawer file cabinet.",
  drawers: "Three drawers for tools and small supplies.",
  cupboard: "Wide, low cabinet with double doors.",
  locker: "Tall, double-door storage for larger projects.",
  bins: "Twelve open cubbies for project materials.",
  cube: "Four divided workstations sharing one ceiling power connection.",
  advisor:
    "U-shaped desk with a 5½ ft back panel and a 3½ ft left panel. Open front and right-side entry.",
  wall: "A fixed display that attaches to a solid wall segment.",
  rolling: "A display on casters for presentations across work zones.",
  desk: "A compact work surface for one student.",
  seat: "A straight-backed chair for desks and group tables.",
  meeting: "A shared table for planning and small-group work.",
  shelf: "Open shelving for project bins, books and supplies.",
  board: "A two-sided writing surface on a mobile frame.",
  printer: "A desktop printer and its supporting work surface.",
  sofa: "Soft seating for reading, meetings and independent work.",
};
const names = {
  round: "Round table",
  low: "Grey table",
  mobile: "Rolling table",
  blue: "Blue sofa",
  armchair: "White chair",
  arius: "Yamaha Arius",
  rgbPanel: "RGB panel",
  softbox: "Softbox",
  rodecaster: "RØDECaster Pro",
  x1c: "Bambu Lab X1C",
  laser: "Glowforge Plus HD",
  pair: "Wall pair",
  island: "Center pair",
  station: "Student station",
  drawers: "Drawers",
  cupboard: "Wide cabinet",
  locker: "Tall cabinet",
  bins: "Cubbies",
  cube: "Cubicle block",
  advisor: "Advisor U-desk",
  printer: "3D printer",
  seat: "Chair",
  shelf: "Shelving",
  board: "Whiteboard",
  meeting: "Team table",
  sofa: "Sofa",
};
export function assetName(k) {
  return names[k] || catalog[k][0];
}
const boxes = Object.fromEntries(
  Object.entries(catalog).map(([kind, row]) => [
    kind,
    parts({ kind, color: row[3] }),
  ]),
);
export function size(k, width, o) {
  if (k === "rodecaster") return "350 × 275 × 82 mm";
  if (specs[k]) {
    const [, w, d, h] = specs[k];
    return (
      [w, d, o?.height ?? h].join(" × ") +
      " in" +
      (k === "toolTop" ? " (estimated)" : "")
    );
  }
  if (o?.diagonal)
    return (
      [
        width.toFixed(2),
        catalog[k][2],
        +(((width - 0.16) * 9) / 16 + 0.16).toFixed(2),
      ].join(" × ") + " ft"
    );
  if (["round", "mobile", "blue", "armchair", "low"].includes(k))
    return {
      round: "Ø 60″ × 30″",
      mobile: "72″ × 30″ × 29.5″",
      blue: "55″ × 30″ × 30″",
      armchair: "31″ × 31″ × 30″",
      low: "Ø 36″ × 16″",
    }[k];
  const [, w, d] = catalog[k];
  const max =
    Math.max(...boxes[k].map((p) => p.y + p.h)) -
    Math.min(...boxes[k].map((p) => p.y));
  return [width ?? w, d, +max.toFixed(2)].join(" × ") + " ft";
}
// A tiny orthographic projection shares the planner's actual meshes and
// dimensions. No extra WebGL context is needed for each library tile.
function projection(kind, angle) {
  const sin = Math.sin(angle),
    cos = Math.cos(angle);
  const project = (x, y, z) => [
    cos * x - sin * z,
    0.46 * (sin * x + cos * z) - 0.89 * y,
  ];
  const faces = [];
  for (const { x, y, z, a, b, h, c, round, brace, yaw = 0 } of boxes[kind]) {
    const dx = a / 2,
      dz = b / 2;
    const X = sin > 0 ? dx : -dx,
      Z = cos > 0 ? dz : -dz;
    const point = ([u, v, w]) => {
      if (brace) w = (v ? -dz : dz) + Math.sign(w) * dx;
      const theta = (yaw * Math.PI) / 180;
      return project(
        x + u * Math.cos(theta) - w * Math.sin(theta),
        y + v,
        z + w * Math.cos(theta) + u * Math.sin(theta),
      );
    };
    const depth = sin * x + cos * z + 0.52 * (y + h / 2);
    const face = (shade, ...points) =>
      faces.push({ depth, c, shade, p: points.map(point) });
    if (round) {
      const ring = Array.from({ length: 32 }, (_, i) => [
        dx * Math.cos((i * Math.PI) / 16),
        h,
        dz * Math.sin((i * Math.PI) / 16),
      ]);
      for (let i = 0; i < 32; i++) {
        const a = ring[i],
          b = ring[(i + 1) % 32];
        face(0.25, a, b, [b[0], 0, b[2]], [a[0], 0, a[2]]);
      }
      face(0, ...ring);
      continue;
    }
    face(0, [-dx, h, -dz], [dx, h, -dz], [dx, h, dz], [-dx, h, dz]);
    face(0.28, [X, 0, -dz], [X, 0, dz], [X, h, dz], [X, h, -dz]);
    face(0.12, [-dx, 0, Z], [dx, 0, Z], [dx, h, Z], [-dx, h, Z]);
  }
  const [_, w, d] = catalog[kind];
  const height = Math.max(...boxes[kind].map((p) => p.y + p.h));
  const r = Math.max(
    Math.hypot(w, d) * 0.58,
    (height * 0.89 + Math.hypot(w, d) * 0.46) * 0.7,
  );
  return {
    faces: faces.sort((a, b) => a.depth - b.depth),
    r,
    cy: -height * 0.445,
  };
}
export const AssetIcon = React.memo(function AssetIcon({ kind, spin = false }) {
  const [angle, set] = useState(0.61);
  useEffect(() => {
    if (!spin) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame,
      previous = 0;
    const start = performance.now();
    const tick = (time) => {
      if (!reduced.matches && time - previous > 32) {
        set(0.61 + (time - start) / 1650);
        previous = time;
      }
      frame = requestAnimationFrame(tick);
    };
    if (!reduced.matches) frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [spin]);
  const { faces, r, cy } = projection(kind, angle);
  return (
    <svg
      aria-hidden="true"
      viewBox={[-r, cy - r * 0.76, r * 2, r * 1.52].join(" ")}
      className="assetIcon"
    >
      {faces.map(({ p, c, shade }, i) => (
        <polygon
          key={i}
          points={p.join(" ")}
          fill={c}
          style={{
            filter: shade ? "brightness(" + (1 - shade) + ")" : undefined,
          }}
          stroke="#14332e"
          strokeOpacity=".16"
          strokeWidth={r * 0.006}
        />
      ))}
    </svg>
  );
});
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
const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
});
export const money = (cents) => dollars.format(cents / 100);
export function Stock({ kind, used = 0 }) {
  const qty = stock[kind];
  if (!qty)
    return prices[kind] ? (
      <span className="stockQty">{money(prices[kind])} each</span>
    ) : null;
  return (
    <span className="stockQty" data-over={used > qty}>
      Qty {qty} ·{" "}
      {used > qty
        ? "Additional needed · " + (used - qty)
        : qty - used + " left"}
    </span>
  );
}
export function Assets({ add, disabled, objects, experimental }) {
  const groups = experimental ? { ...schoolGroups, ...categories } : categories;
  const [owned, zone] = useState(false);
  const { counts } = inventory(objects);
  const belongs = (k) => !!stock[k] === owned;
  const [category, filter] = useState("");
  const [tip, display] = useState(null),
    [query, search] = useState("");
  const timer = useRef(),
    warm = useRef(false);
  function leave() {
    clearTimeout(timer.current);
    display(null);
  }
  function enter(e, kind) {
    leave();
    const rect = e.currentTarget.getBoundingClientRect();
    function reveal() {
      warm.current = true;
      display({
        kind,
        left: Math.min(innerWidth - 266, rect.right + 12),
        top: Math.max(8, Math.min(innerHeight - 300, rect.top - 34)),
      });
    }
    if (warm.current) reveal();
    else timer.current = setTimeout(reveal, 2000);
  }
  useEffect(() => {
    window.addEventListener("resize", leave);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("resize", leave);
    };
  }, []);
  const sections = Object.entries(groups)
    .filter(([name]) => !category || name === category)
    .map(([name, kinds]) => [
      name,
      kinds.filter(
        (k) =>
          belongs(k) &&
          (name + " " + catalog[k][0] + " " + assetName(k))
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
      ),
    ])
    .filter(([, keys]) => keys.length);
  return (
    <>
      <div className="assetSource" role="group" aria-label="Asset source">
        {["Purchased", "Owned"].map((label, i) => (
          <button
            key={label}
            aria-pressed={owned === !!i}
            onClick={() => {
              leave();
              filter("");
              search("");
              zone(!!i);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="assetSearch">
        <Fa name="magnifying-glass" />
        <input
          type="search"
          placeholder="Search assets"
          aria-label="Search assets"
          value={query}
          onChange={(e) => {
            leave();
            search(e.target.value);
          }}
        />
      </div>
      <select
        className="assetCategory"
        aria-label="Asset category"
        value={category}
        onChange={(e) => {
          leave();
          filter(e.target.value);
        }}
      >
        <option value="">All categories</option>
        {Object.keys(groups)
          .filter((name) => groups[name].some(belongs))
          .map((name) => (
            <option key={name}>{name}</option>
          ))}
      </select>
      <div
        className="assetTiles"
        key={String(owned) + category + query}
        onScroll={leave}
      >
        {sections.map(([name, keys]) => (
          <React.Fragment key={name}>
            <b className="categoryHeading">
              {name}
              <span>{keys.length}</span>
            </b>
            {keys.map((k) => (
              <button
                key={k}
                disabled={disabled}
                aria-label={"Add " + catalog[k][0]}
                onPointerEnter={(e) => {
                  if (e.pointerType !== "touch") enter(e, k);
                }}
                onPointerLeave={leave}
                onFocus={(e) => {
                  if (e.currentTarget.matches(":focus-visible")) enter(e, k);
                }}
                onBlur={leave}
                onClick={() => {
                  leave();
                  add(k);
                }}
              >
                <AssetIcon kind={k} />
                <span>{assetName(k)}</span>
                <Stock kind={k} used={counts[k]} />
              </button>
            ))}
          </React.Fragment>
        ))}
        {!sections.length && <p>No matches</p>}
      </div>
      {tip && (
        <div
          className="assetTip"
          role="tooltip"
          style={{ left: tip.left, top: tip.top }}
        >
          <AssetIcon key={tip.kind} kind={tip.kind} spin />
          <strong>{catalog[tip.kind][0]}</strong>
          <p>
            {notes[tip.kind] ||
              equipment[tip.kind]?.[4] ||
              specs[tip.kind]?.[5]}
          </p>
          <small>W × D × H · {size(tip.kind)}</small>
        </div>
      )}
    </>
  );
}
