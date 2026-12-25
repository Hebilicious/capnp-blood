import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Lane } from "../src/vein/lane.ts";
import { instantiate } from "../src/wire.ts";

const replay = await instantiate(readFileSync(new URL("../src/vein.wasm", import.meta.url)));
const trip = (lane: Lane) => {
  lane.advance(1);
  lane.advance(1);
};

test("without pipelining, a press does nothing until the answer is back", () => {
  const lane = new Lane(replay, false);
  for (const sent of [1, 2, 3]) {
    assert.equal(lane.press(), true);
    assert.equal(lane.press(), false);
    trip(lane);
    assert.equal(lane.status.sent, sent);
    assert.equal(lane.status.answered, sent);
  }
  assert.deepEqual(lane.status, { ready: false, sent: 3, answered: 3, trips: 3, done: true });
});

test("with pipelining, three presses in a row take one trip", () => {
  const lane = new Lane(replay, true);
  assert.deepEqual([lane.press(), lane.press(), lane.press(), lane.press()], [true, true, true, false]);
  trip(lane);
  assert.deepEqual(lane.status, { ready: false, sent: 3, answered: 3, trips: 1, done: true });
});

test("with pipelining, a press after an answer starts another trip", () => {
  const lane = new Lane(replay, true);
  lane.press();
  trip(lane);
  lane.press();
  lane.press();
  trip(lane);
  assert.deepEqual(lane.status, { ready: false, sent: 3, answered: 3, trips: 2, done: true });
});

test("cells keep their distance and arrive in order", () => {
  const lane = new Lane(replay, true);
  lane.press();
  lane.press();
  lane.press();
  lane.advance(.5, .1);
  assert.deepEqual(lane.cells.map(cell => +cell.progress.toFixed(3)), [.5, .4, .3]);
  for (let i = 0; i < 40; i++) lane.advance(.1, .1);
  assert.equal(lane.cells.length, 0);
  assert.equal(lane.status.done, true);
});
