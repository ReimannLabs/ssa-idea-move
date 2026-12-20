import test from "node:test";
import assert from "node:assert/strict";
import { buildLevel, buildingShell } from "./campus.js";
const room = {
  name: "Office",
  floor: "carpet",
  wall: "plaster",
  x: 0,
  y: 0,
  w: 20,
  h: 15,
  openings: [],
};
const level = {
  site: "Lawn",
  rooms: [
    {
      ...room,
      openings: [
        { edge: 1, start: 5, width: 3, type: "door" },
        { edge: 2, start: 6, width: 4, type: "glass" },
      ],
    },
    { ...room, x: 20, y: 3, h: 10 },
    { ...room, y: 15, x: 5, w: 11 },
  ],
};
test("shared openings cut both faces with reversed offsets and no double doors", () => {
  const plan = buildLevel(level);
  assert.deepEqual(plan.rooms[1][4], [[3, 5, 3, "door"]]);
  assert.deepEqual(plan.rooms[2][4], [[0, 5, 4, "glass"]]);
  const doubled = structuredClone(level);
  doubled.rooms[1].openings = [{ edge: 3, start: 5, width: 3, type: "door" }];
  assert.throws(() => buildLevel(doubled), /overlap/);
  const shell = buildingShell([level, level]);
  assert.equal(shell.rooms.length, 6);
  assert.equal(shell.styles["2.A"].elevation, 10.3);
  assert.equal(shell.styles["2.A"].floor, "carpet");
});
test("overlaps, oversized rooms, split openings and invalid styles are rejected", () => {
  for (const patch of [{ x: 19 }, { w: 130 }, { y: 6 }, { floor: "bad" }]) {
    const draft = structuredClone(level);
    Object.assign(draft.rooms[1], patch);
    assert.throws(() => buildLevel(draft));
  }
});

import {
  mergeRooms,
  floorPlan,
  validateBuilding,
  corners,
  contains,
} from "./campus.js";
import { overCutout } from "./collision.js";
test("merging removes partitions, remaps windows and preserves concave footprints", () => {
  const right = {
    ...room,
    x: 20,
    h: 10,
    openings: [{ type: "glass", edge: 0, start: 2, width: 5 }],
  };
  const left = {
    ...room,
    openings: [{ edge: 1, start: 2, width: 3, type: "door" }],
  };
  const merged = mergeRooms([left, right]);
  assert.equal(corners(merged).length, 6);
  assert.equal(contains(merged, 25, 12), false);
  const plan = buildLevel({ site: "Lawn", rooms: [merged] });
  assert.deepEqual(plan.rooms[0][4], [[0, 22, 5, "glass"]]);
  assert.throws(() => mergeRooms([left, { ...right, x: 25 }]), /sharing walls/);
  assert.equal(mergeRooms([left, { ...right, h: 15 }]).w, 40);
});
test("openings require an upper floor and clearance, and stack through multiple levels", () => {
  const base = { site: "Lawn", rooms: [room] },
    cut = { x: 6, y: 4, w: 8, h: 7 },
    level = { ...base, cutouts: [cut] };
  assert.throws(() => validateBuilding([level]), /below/);
  assert.throws(
    () => validateBuilding([base, { ...level, cutouts: [{ ...cut, x: 0 }] }]),
    /1 ft/,
  );
  assert.throws(
    () => validateBuilding([base, { ...level, cutouts: [cut, cut] }]),
    /1 ft/,
  );
  const plan = floorPlan([base, level, level], 2);
  assert.deepEqual(plan.below.styles.A.cutouts, [cut]);
  assert.deepEqual(plan.below.below.cutouts, []);
  assert.equal(contains(cut, ...plan.rooms[0][2]), false);
  const seat = { kind: "seat", x: 10, z: 6, angle: 0, color: "#111111" };
  assert.ok(overCutout(seat, [cut]));
  assert.ok(!overCutout({ ...seat, x: 2 }, [cut]));
});
