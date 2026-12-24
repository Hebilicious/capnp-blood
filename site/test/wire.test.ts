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
    trips: ["Bootstrap", "Return", "Finish, Call album", "Return", "Finish, Call photo", "Return", "Finish"],
    outcomes: ["photo"],
  });
});

test("a pipelined connection takes one round trip", () => {
  assert.deepEqual(run(true), {
    trips: ["Bootstrap, Call album, Call photo", "Return, Return, Return", "Finish, Finish, Finish"],
    outcomes: ["photo"],
  });
});

test("the server refuses a call whose text changed, and the call pipelined on it", () => {
  const { outcomes } = run(true, flip("Call album", (bytes) => Buffer.from(bytes).indexOf("holiday")));
  assert.deepEqual(outcomes, ['there is no "Holiday"', 'there is no "Holiday"']);
});

test("a frame that does not decode closes the connection", () => {
  const { trips, outcomes } = run(true, flip("Bootstrap", () => 0));
  assert.deepEqual(trips, ["Bootstrap, Call album, Call photo", "Abort"]);
  assert.equal(new Set(outcomes).size, 1);
});

test("no single changed bit in a request stops the library from answering", () => {
  const requests = connect(replay, true).start().frames;
  requests.forEach((request, index) => {
    for (let bit = 0; bit < request.bytes.length * 8; bit++) {
      const connection = connect(replay, true);
      let frames = connection.start().frames;
      const bytes = frames[index]?.bytes;
      assert.ok(bytes);
      bytes[bit >> 3] = (bytes[bit >> 3] ?? 0) ^ (1 << (bit & 7));
      while (frames.length > 0) frames = frames.flatMap((frame) => connection.deliver(frame).frames);
    }
  });
});
