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
