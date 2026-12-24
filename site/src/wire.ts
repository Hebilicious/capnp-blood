export type Side = "client" | "server";
export type Frame = { readonly to: Side; readonly label: string; readonly bytes: Uint8Array };
export type Step = { readonly frames: readonly Frame[]; readonly result?: string; readonly error?: string };

type Exports = {
  readonly memory: WebAssembly.Memory;
  readonly blood_alloc: (size: number, align: number) => number;
  readonly blood_free: (pointer: number, size: number) => void;
  readonly vein_replay: (log: number, logLength: number, out: number, outLength: number) => number;
};
export type Replay = (log: Uint8Array) => Uint8Array;

const outSize = 16_384;

const isExports = (exports: object): exports is Exports => "vein_replay" in exports && "blood_alloc" in exports;

export const instantiate = async (module: Promise<Response> | BufferSource): Promise<Replay> => {
  const { instance } = module instanceof Promise ? await WebAssembly.instantiateStreaming(module) : await WebAssembly.instantiate(module);
  const { exports } = instance;
  if (!isExports(exports)) throw new Error("The module does not export vein_replay.");
  return (log) => {
    const input = exports.blood_alloc(log.length, 16) >>> 0;
    const out = exports.blood_alloc(outSize, 16) >>> 0;
    new Uint8Array(exports.memory.buffer, input, log.length).set(log);
    const length = exports.vein_replay(input, log.length, out, outSize) >>> 0;
    const result = new Uint8Array(exports.memory.buffer, out, length).slice();
    exports.blood_free(input, log.length);
    exports.blood_free(out, outSize);
    return result;
  };
};

const text = new TextDecoder();

const decode = (out: Uint8Array): Step => {
  const view = new DataView(out.buffer);
  const frames: Frame[] = [];
  let step: { result?: string; error?: string } = {};
  for (let at = 0; at < out.length; ) {
    const kind = out[at];
    const labelEnd = at + 6 + (out[at + 1] ?? 0);
    const end = labelEnd + view.getUint32(at + 2, true);
    const body = out.slice(labelEnd, end);
    if (kind === 1 || kind === 2) frames.push({ to: kind === 1 ? "server" : "client", label: text.decode(out.subarray(at + 6, labelEnd)), bytes: body });
    else if (kind === 3) step = { ...step, result: text.decode(body) };
    else step.error ??= text.decode(body);
    at = end;
  }
  return { frames, ...step };
};

/** One client and one server, both in Blood. `deliver` hands a frame to the side it travels to. */
export const connect = (replay: Replay, pipelined: boolean) => {
  let log = Uint8Array.of(pipelined ? 1 : 0);
  const run = (operation: number, body: Uint8Array): Step => {
    const next = new Uint8Array(log.length + 5 + body.length);
    next.set(log);
    next[log.length] = operation;
    new DataView(next.buffer).setUint32(log.length + 1, body.length, true);
    next.set(body, log.length + 5);
    log = next;
    return decode(replay(log));
  };
  return {
    start: () => run(0, new Uint8Array()),
    deliver: (frame: Frame) => run(frame.to === "server" ? 1 : 2, frame.bytes),
  };
};
