import {
  inventory,
  dimensions,
  screens,
  catalog,
  parts,
  validOptions,
} from "./furniture.js";
import test from "node:test";
import assert from "node:assert/strict";
import { fitCounter, placement, translateSelection } from "./placement.js";
const room = {
  width: 25,
  depth: 20,
  segments: [
    { x: 0, z: 0, u: 1, v: 0, l: 10, type: "wall" },
    { x: 10, z: 0, u: 1, v: 0, l: 5, type: "door" },
    { x: 15, z: 0, u: 1, v: 0, l: 10, type: "glass" },
    { x: 25, z: 0, u: 0, v: 1, l: 20, type: "wall" },
  ],
};
const place = (x, z, grid = 1, walls = true, free = false) =>
  placement({ kind: "bench" }, { x, z }, room, { grid, walls }, free);
test("grid spacing, free override and disabled snapping", () => {
  assert.deepEqual(place(4.44, 8.76), { x: 4, z: 9 });
  assert.deepEqual(place(4.44, 8.76, 0.25), { x: 4.5, z: 8.75 });
  assert.deepEqual(place(4.44, 1.12, 0, false), { x: 4.44, z: 1.12 });
  assert.deepEqual(place(4.44, 1.12, 1, true, true), { x: 4.44, z: 1.12 });
});
test("wall contact respects furniture depth, orientation and wall ends", () => {
  assert.deepEqual(place(4.4, 2), { x: 4, z: 1.5 + 0.36, angle: 0 });
  assert.deepEqual(place(23, 10.2), { x: 23.14, z: 10, angle: 90 });
  assert.ok(place(3, 2).x >= 3.36);
  assert.equal(place(12, 2).angle, undefined);
  assert.equal(place(17, 2).angle, undefined);
  assert.equal(place(5, -1).angle, undefined);
});
test("short walls are skipped and grid can be switched off independently", () => {
  assert.deepEqual(place(4.24, 1, 0), { x: 4.24, z: 1.5 + 0.36, angle: 0 });
  assert.deepEqual(place(4.24, 1, 1, false), { x: 4, z: 1 });
  const small = { ...room, segments: [{ ...room.segments[0], l: 5 }] };
  assert.deepEqual(
    placement({ kind: "bench" }, { x: 3, z: 1 }, small, {
      walls: true,
      grid: 1,
    }),
    { x: 3, z: 1 },
  );
});

test("extended work surfaces have intermediate posts and support equipment", () => {
  const bench = {
    kind: "bench",
    color: "#ff8844",
    width: 13,
    gear: ["x1c", "laser"],
    offset: 1,
  };
  assert.ok(validOptions(bench));
  const boxes = parts(bench);
  assert.equal(boxes.filter((p) => p.h === 3 && p.y === 0).length, 8);
  assert.equal(
    Math.min(...boxes.filter((p) => p.y >= 3.2).map((p) => p.y)),
    3.2,
  );
  assert.ok(!validOptions({ ...bench, width: 4 }));
  assert.ok(!validOptions({ ...bench, gear: ["seat"] }));
  assert.ok(!validOptions({ ...bench, offset: 5 }));
  assert.ok(!validOptions({ ...bench, width: 300 }));
  assert.ok(!validOptions({ kind: "peg", width: 4, color: "#ff8844" }));
  assert.ok(validOptions({ kind: "peg", width: 16, color: "#ffffff" }));
  assert.equal(
    placement(bench, { x: 5, z: 1 }, room, { walls: true }).angle,
    undefined,
  );
});
test("all asset models have finite, positive dimensions and stay within nominal footprints including trim", () => {
  for (const [kind, [, w, d, color]] of Object.entries(catalog)) {
    const pieces = parts({ kind, color });
    assert.ok(pieces.length);
    for (const p of pieces) {
      assert.ok([p.x, p.y, p.z, p.a, p.b, p.h].every(Number.isFinite), kind);
      assert.ok(p.a > 0 && p.b > 0 && p.h > 0, kind);
      assert.ok(
        Math.abs(p.x) + p.a / 2 <= w / 2 + 0.1 &&
          Math.abs(p.z) + p.b / 2 <= d / 2 + 0.1,
        kind,
      );
    }
  }
});

test("wall fixtures stay attached from the hallway even during free drag", () => {
  for (const kind of ["wall", "counter", "peg"]) {
    const item = { kind, x: 5, z: -2 };
    const pos = placement(item, item, room, { grid: 0, walls: false }, true);
    assert.equal(pos.x, 5);
    assert.equal(pos.z, 0.36 + catalog[kind][2] / 2);
    assert.equal(pos.angle, 0);
  }
  const fit = fitCounter({ kind: "counter", x: 24, z: 7 }, room);
  assert.equal(fit.width, 19.28);
  assert.equal(fit.angle, 90);
  assert.equal(fit.z, 10);
  assert.equal(fit.x, 23.64);
});
test("connected rows, 80-inch TV and furniture dimensions", () => {
  const row = { kind: "island", count: 4, desks: [[], ["book", "divider"]] };
  assert.ok(validOptions(row));
  assert.equal(dimensions(row)[1], 20);
  assert.equal(parts(row).filter((p) => p.h === 4.6).length, 4);
  const { w, h } = screens({ kind: "wall", diagonal: 80 });
  assert.ok(Math.abs(Math.hypot(w, h) * 12 - 80) < 1e-6);
  assert.ok(!validOptions({ kind: "wall", diagonal: 81 }));
  for (const [kind, width, depth, height] of [
    ["round", 60, 60, 30],
    ["mobile", 72, 30, 29.5],
    ["low", 36, 36, 16],
    ["blue", 55, 30, 30],
    ["armchair", 31, 31, 30],
  ]) {
    const [, a, b] = dimensions({ kind });
    assert.equal(a * 12, width);
    assert.equal(b * 12, depth);
    assert.equal(
      Math.round(Math.max(...parts({ kind }).map((p) => p.y + p.h)) * 120) / 10,
      height,
    );
  }
});

test("group translations retain relative spacing, settings and wall contact", () => {
  const source = [
    { kind: "desk", x: 3, z: 3, angle: 90, desks: [["book"]] },
    { kind: "seat", x: 7, z: 4, angle: 90 },
    { kind: "wall", x: 4, z: 0.585, angle: 0 },
  ];
  const [desk, seat, screen] = translateSelection(
    source,
    [0, 1, 2],
    -6,
    1,
    room,
  );
  assert.equal(desk.x, 0);
  assert.equal(seat.x - desk.x, 4);
  assert.equal(seat.z - desk.z, 1);
  assert.deepEqual(desk.desks, [["book"]]);
  assert.equal(screen.z, 0.585);
  assert.equal(source[0].x, 3);
});

test("inventory counts connected pairs, equipped surfaces and accessories", () => {
  assert.deepEqual(
    inventory([
      { kind: "pair", count: 3, desks: [["ipad"], ["ipad", "book"]] },
      { kind: "cube" },
      { kind: "station" },
      { kind: "bench", gear: ["laser", "x1c", "x1c"] },
    ]),
    {
      total: 12,
      stations: 11,
      counts: {
        pair: 3,
        ipad: 2,
        book: 1,
        cube: 1,
        station: 1,
        bench: 1,
        laser: 1,
        x1c: 2,
      },
    },
  );
});

test("owned stock and model dimensions match the school inventory", async () => {
  const { stock, specs } = await import("./owned.js");
  assert.equal(Object.keys(stock).length, 21);
  assert.equal(
    Object.values(stock).reduce((a, b) => a + b, 0),
    167,
  );
  for (const [kind, [, w, d, h]] of Object.entries(specs)) {
    const item = { kind, color: catalog[kind][3] };
    assert.deepEqual(dimensions(item).slice(1), [w / 12, d / 12]);
    const top = Math.max(...parts(item).map((p) => p.y + p.h)) * 12;
    assert.ok(Math.abs(top - h) < 0.02, kind);
    assert.equal(
      validOptions(item),
      !["toolTop", "imac", "rodecaster"].includes(kind),
    );
  }
  const bench = { kind: "warehouse", gear: ["toolTop"] };
  assert.ok(validOptions(bench));
  assert.equal(inventory([bench, bench]).counts.toolTop, 2);
  assert.equal(inventory([{ kind: "computer" }]).stations, 1);
  assert.equal(validOptions({ kind: "adjustable", height: 37 }), false);
  assert.equal(validOptions({ kind: "desk", height: 30 }), false);
  assert.equal(validOptions({ kind: "library", shelfShift: 6 }), false);
});

import { conflict, overlap } from "./collision.js";
import { fits, displayKeys, seatTotals, capacity } from "./furniture.js";
test("solid worktops block overlaps but allow tucked chairs and flush edges", () => {
  const desk = { kind: "desk", x: 0, z: 0, angle: 0 };
  const chair = { kind: "seat", x: 0, z: 1, angle: 180 };
  assert.equal(overlap(desk, chair), false);
  assert.equal(overlap(desk, { ...chair, z: 0 }), true);
  assert.equal(overlap(desk, { ...desk, x: 4 }), false);
  assert.deepEqual(
    conflict([desk, { ...desk, x: 3.8, kind: "adjustable" }]),
    [0, 1],
  );
  assert.equal(overlap(desk, { ...desk, x: 3, angle: 45 }), true);
  assert.equal(
    overlap(desk, { ...desk, x: 4, z: 3.5, kind: "blueRound" }),
    false,
  );
});
test("seating, independent screens, accessories and stock", () => {
  const o = {
    kind: "computer",
    desks: [["mini", "mini"]],
    seats: ["mesh", "mesh"],
  };
  assert.ok(validOptions(o));
  assert.equal(capacity(o), 2);
  assert.equal(fits(o, 0, ["mini", "mini", "book"]), false);
  assert.equal(validOptions({ ...o, kind: "desk" }), false);
  assert.equal(validOptions({ ...o, seats: [...o.seats, "seat"] }), false);
  assert.deepEqual(
    parts(o)
      .filter((p) => p.face)
      .map((p) => p.face),
    ["0-mini-0", "0-mini-1"],
  );
  const round = {
    kind: "blueRound",
    desks: Array(4).fill(["book", "macbook"]),
    seats: Array(4).fill("seat"),
    partitions: true,
  };
  assert.ok(validOptions(round));
  assert.equal(displayKeys(round).length, 4);
  assert.equal(inventory([o, round]).counts.mesh, 2);
  const grouped = { ...o, role: "advisor", seatGroup: "desk" };
  assert.deepEqual(seatTotals([grouped, grouped, round, o]), {
    student: 6,
    advisor: 1,
    flex: 0,
  });
});
test("ordinary desks snap along a window sill, TVs stay on solid wall", () => {
  const data = {
    ...room,
    segments: ["wall", "glass", "wall"].map((type, i) => ({
      type,
      x: 4 * i,
      z: 0,
      l: 4,
      u: 1,
      v: 0,
      edge: 0,
      room: "A",
      startCorner: i === 0,
      endCorner: i === 2,
    })),
  };
  const snap = (kind) =>
    placement({ kind, diagonal: 36 }, { x: 6, z: 1 }, data, {
      walls: true,
      grid: 0,
    });
  assert.ok(Math.abs(snap("bench").z - 1.86) < 1e-6);
  assert.ok(Math.abs(snap("wall").x - 6) > 2);
});

import { wallRow } from "./placement.js";
test("multi-selected desks line up flush on a wall and stay clear of doors", () => {
  const desks = [
    { kind: "computer", x: 9, z: 5 },
    { kind: "desk", x: 2, z: 4 },
  ];
  const row = wallRow(desks, room);
  assert.equal(row[0].x - row[1].x, 4.5);
  assert.ok(Math.abs(row[0].z - 1.61) < 1e-6);
  assert.equal(conflict(row), undefined);
  assert.ok(row[0].x + 2.5 <= 10);
  const right = wallRow(desks, room, null, {
    index: 1,
    point: { x: 24.95, z: 6 },
  });
  assert.equal(right[0].angle, 90);
  assert.equal(right[0].z - right[1].z, 4.5);
  assert.equal(conflict(right), undefined);
  assert.equal(
    wallRow(desks, {
      segments: room.segments.slice(0, 1).map((s) => ({ ...s, l: 8 })),
    }),
    undefined,
  );
  assert.equal(wallRow([...desks, { kind: "seat" }], room), undefined);
});

test("each divided round table quadrant fits a MacBook, iPad and notebook", () => {
  for (const kind of ["round", "blueRound"]) {
    const devices = ["book", "macbook", "ipad"];
    const o = {
      kind,
      partitions: true,
      seats: Array(4).fill("seat"),
      desks: Array(4).fill(devices),
    };
    assert.ok(validOptions(o));
    assert.equal(displayKeys(o).length, 4);
    for (let slot = 0; slot < 4; slot++) {
      assert.ok(fits(o, slot, devices));
      assert.ok(fits(o, slot, ["book"]));
      assert.ok(!fits(o, slot, [...devices, "mini"]));
    }
    const items = parts(o).filter(
      (p) => p.y >= 2.5 && !p.yaw && p.c !== "#5d7372" && p.y < 3.5,
    );
    for (const p of items) {
      if (p.a > 2 || p.b > 2) continue;
      const x = Math.abs(p.x) + p.a / 2,
        z = Math.abs(p.z) + p.b / 2;
      assert.ok(Math.hypot(x, z) < 2.5);
      assert.ok(
        Math.max(Math.abs(p.x) - p.a / 2 - z, Math.abs(p.z) - p.b / 2 - x) >
          0.046,
      );
    }
  }
});

test("media equipment, owned quantities and additional costs", async () => {
  const { stock, additionalCosts } = await import("./owned.js");
  assert.deepEqual(
    [
      stock.lockable,
      stock.adjustable,
      stock.x1c,
      stock.laser,
      stock.imac,
      stock.rodecaster,
      stock.rgbPanel,
      stock.softbox,
    ],
    [3, 6, 1, 1, 2, 1, 1, 2],
  );
  const desk = { kind: "computer", gear: ["imac", "imac"] };
  assert.ok(validOptions(desk));
  assert.deepEqual(
    parts(desk)
      .filter((p) => p.face)
      .map((p) => p.face),
    displayKeys(desk),
  );
  const counts = inventory([
    desk,
    { kind: "bench", gear: ["laser", "x1c"] },
    { kind: "arius" },
    { kind: "arius" },
  ]).counts;
  assert.equal(counts.imac, 2);
  assert.equal(additionalCosts(counts).total, 220000);
  assert.equal(additionalCosts({ imac: 3 }).total, 0);
  for (const kind of ["softbox", "rgbPanel"]) {
    assert.ok(!validOptions({ kind, height: 97 }));
    for (const height of [48, 80, 96]) {
      assert.ok(validOptions({ kind, height }));
      assert.ok(
        Math.abs(
          Math.max(...parts({ kind, height }).map((p) => p.y + p.h)) * 12 -
            height,
        ) < 0.01,
      );
    }
  }
});
