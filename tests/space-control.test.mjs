import assert from "node:assert/strict";
import test from "node:test";
import { createSpaceControl, SPACE_HOLD_MS } from "../app/space-control.ts";

function setup(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const calls = [];
  const control = createSpaceControl({ skill: () => calls.push("skill"), pause: () => calls.push("pause") });
  return { control, calls, elapsed(ms) { now += ms; }, tick(ms) { now += ms; t.mock.timers.tick(ms); } };
}

test("a short space press casts once on release and cancels its pause timer", t => {
  const { control, calls, tick } = setup(t);
  control.down(false);
  tick(SPACE_HOLD_MS - 1);
  assert.deepEqual(calls, []);
  control.up();
  control.up();
  tick(SPACE_HOLD_MS);
  assert.deepEqual(calls, ["skill"]);
});

test("holding space pauses at the threshold without casting or repeating", t => {
  const { control, calls, tick } = setup(t);
  control.down(false);
  control.down(true);
  control.down(false);
  tick(SPACE_HOLD_MS);
  assert.deepEqual(calls, ["pause"]);
  control.down(true);
  tick(1000);
  control.up();
  assert.deepEqual(calls, ["pause"]);
  control.down(false);
  control.up();
  assert.deepEqual(calls, ["pause", "skill"]);
});

test("a delayed timer still treats release at the threshold as a hold", t => {
  const { control, calls, elapsed, tick } = setup(t);
  control.down(false);
  elapsed(SPACE_HOLD_MS);
  control.up();
  tick(SPACE_HOLD_MS);
  assert.deepEqual(calls, ["pause"]);
});

test("blur, visibility changes and cleanup can cancel a pending press", t => {
  const { control, calls, tick } = setup(t);
  control.down(false);
  tick(100);
  control.cancel();
  control.down(true);
  tick(SPACE_HOLD_MS);
  control.up();
  assert.deepEqual(calls, []);
  control.down(false);
  tick(100);
  control.up();
  assert.deepEqual(calls, ["skill"]);
});
