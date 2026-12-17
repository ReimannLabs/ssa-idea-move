import test from "node:test";
import assert from "node:assert/strict";
import { placement } from "./placement.js";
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
