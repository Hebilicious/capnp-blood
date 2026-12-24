import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { connect, instantiate, type Frame } from "../src/wire.ts";

const replay = await instantiate(await readFile(new URL("../src/vein.wasm", import.meta.url)));

const run = (pipelined: boolean, change?: (frame: Frame) => void) => {
  const connection = connect(replay, pipelined);
  let inFlight = connection.start().frames;
  const trips: string[] = [];
  const outcomes: string[] = [];
  while (inFlight.length > 0) {
    trips.push(inFlight.map((frame) => frame.label).join(", "));
    inFlight = inFlight.flatMap((frame) => {
      change?.(frame);
      const { frames, result, error } = connection.deliver(frame);
      if (result !== undefined) outcomes.push(result);
      if (error !== undefined) outcomes.push(error);
      return frames;
    });
  }
  return { trips, outcomes };
};

const flip = (label: string, at: (bytes: Uint8Array) => number) => (frame: Frame) => {
  if (frame.label !== label) return;
  const index = at(frame.bytes);
  frame.bytes[index] = (frame.bytes[index] ?? 0) ^ 0x20;
};

test("a sequential connection takes three round trips", () => {
  assert.deepEqual(run(false), {
    trips: ["Bootstrap", "Return", "Finish, Call authenticate", "Return", "Finish, Call work", "Return", "Finish"],
    outcomes: ["lub-dub"],
  });
});

test("a pipelined connection takes one round trip", () => {
  assert.deepEqual(run(true), {
    trips: ["Bootstrap, Call authenticate, Call work", "Return, Return, Return", "Finish, Finish, Finish"],
    outcomes: ["lub-dub"],
  });
});

test("the server refuses a call whose text changed, and the call pipelined on it", () => {
  const { outcomes } = run(true, flip("Call authenticate", (bytes) => Buffer.from(bytes).indexOf("open vein")));
  assert.deepEqual(outcomes, ['the server does not know "Open vein"', 'the server does not know "Open vein"']);
});

test("a frame that does not decode closes the connection", () => {
  const { trips, outcomes } = run(true, flip("Bootstrap", () => 0));
  assert.deepEqual(trips, ["Bootstrap, Call authenticate, Call work", "Abort"]);
  assert.equal(new Set(outcomes).size, 1);
});
