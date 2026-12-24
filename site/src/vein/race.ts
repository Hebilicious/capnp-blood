import { connect, type Frame, type Replay, type Side } from "../wire.ts";

export const questions = ["hello?", "let me in", "heartbeat?"];
const answers = ["hi", "come in", "lub-dub"];
const calls: Readonly<Record<string, number>> = { Bootstrap: 0, "Call authenticate": 1, "Call work": 2 };

export type Cell = {
  readonly frame: Frame;
  readonly original: Uint8Array;
  readonly says: string;
};

type Flight =
  | { kind: "moving"; cells: Cell[]; progress: number }
  | { kind: "stopped" }
  | { kind: "clot"; reason: string; at: Side };

export type Status = { readonly asked: number; readonly answered: number; readonly trips: number; readonly reason: string | undefined };

export const words = (bytes: Iterable<number>) =>
  [...String.fromCharCode(...Array.from(bytes, (byte) => (byte < 127 ? byte : 0))).matchAll(/[ -~]{3,}/g)];

export const changed = ({ frame, original }: Cell) => frame.bytes.some((byte, i) => byte !== original[i]);

export const speech = (cell: Cell) => (changed(cell) ? (words(cell.frame.bytes)[0]?.[0] ?? "???") : cell.says);

export class Lane {
  flight: Flight;
  private asked = 0;
  private answered = 0;
  private trips = 0;
  private deliver;

  constructor(replay: Replay, pipelined: boolean) {
    const connection = connect(replay, pipelined);
    this.deliver = connection.deliver;
    this.flight = this.send(connection.start().frames);
  }

  get status(): Status {
    const { asked, answered, trips, flight } = this;
    return { asked, answered, trips, reason: flight.kind === "clot" ? flight.reason : undefined };
  }

  get done() {
    return this.answered === questions.length;
  }

  advance(fraction: number) {
    const batch = this.flight;
    if (batch.kind !== "moving") return;
    batch.progress += fraction;
    if (batch.progress < 1) return;
    const next: Frame[] = [];
    let clot: Flight | undefined;
    if (batch.cells[0]?.frame.to === "client" && !this.done) this.trips++;
    for (const { frame } of batch.cells) {
      const step = this.deliver(frame);
      if (step.error !== undefined) clot ??= { kind: "clot", reason: step.error, at: frame.to };
      else if (frame.label === "Return") this.answered++;
      next.push(...step.frames);
    }
    this.flight = clot ?? this.send(next);
  }

  private send(frames: readonly Frame[]): Flight {
    if (!frames.length) return { kind: "stopped" };
    let reply = this.answered;
    const cells = frames.map((frame) => {
      const call = calls[frame.label];
      if (call !== undefined) this.asked = call + 1;
      const says = call !== undefined ? questions[call] : frame.label === "Return" ? answers[reply++] : frame.label === "Refusal" ? "no" : "";
      return { frame, original: frame.bytes.slice(), says: says ?? "" };
    });
    return { kind: "moving", progress: 0, cells };
  }
}

export type Race =
  | { kind: "idle" }
  | { kind: "running"; lanes: Lane[] }
  | { kind: "caught"; lanes: Lane[]; cell: Cell };

export const pump = (replay: Replay): Race => ({ kind: "running", lanes: [new Lane(replay, false), new Lane(replay, true)] });

/** A press starts a new race only when the last one is over: each lane has its answers, or one is blocked. */
export const over = (race: Race) =>
  race.kind === "idle" || race.lanes.every((lane) => lane.done) || race.lanes.some((lane) => lane.flight.kind === "clot");

export function catchCell(race: Race, cell: Cell): Race {
  if (race.kind === "running" && race.lanes.some((lane) => lane.flight.kind === "moving" && lane.flight.cells.includes(cell))) {
    return { ...race, kind: "caught", cell };
  }
  return race;
}
