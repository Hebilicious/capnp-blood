import { connect, type Frame, type Replay, type Side } from "../wire.ts";

export type Cell = {
  frame: Frame;
  original: Uint8Array;
};

type Flight =
  | { kind: "moving"; cells: Cell[]; progress: number }
  | { kind: "stopped" }
  | { kind: "clot"; reason: string; at: Side };

export class Lane {
  flight: Flight;
  trips = 0;
  answer: string | undefined;
  private deliver;

  constructor(replay: Replay, pipelined: boolean) {
    const connection = connect(replay, pipelined);
    this.deliver = connection.deliver;
    this.flight = flight(connection.start().frames);
  }

  advance(fraction: number) {
    const batch = this.flight;
    if (batch.kind !== "moving") return;
    batch.progress += fraction;
    if (batch.progress < 1) return;
    const next: Frame[] = [];
    let clot: Flight | undefined;
    if (batch.cells[0]?.frame.to === "client" && this.answer === undefined) this.trips++;
    for (const { frame } of batch.cells) {
      const step = this.deliver(frame);
      if (step.error !== undefined) {
        clot ??= { kind: "clot", reason: step.error, at: frame.to };
      }
      this.answer ??= step.result;
      next.push(...step.frames);
    }
    this.flight = clot ?? flight(next);
  }
}

function flight(frames: readonly Frame[]): Flight {
  if (!frames.length) return { kind: "stopped" };
  return { kind: "moving", progress: 0, cells: frames.map(frame => ({ frame, original: frame.bytes.slice() })) };
}

export type Race =
  | { kind: "idle" }
  | { kind: "running"; lanes: Lane[] }
  | { kind: "caught"; lanes: Lane[]; cell: Cell };

export function pump(replay: Replay): Race {
  return { kind: "running", lanes: [new Lane(replay, false), new Lane(replay, true)] };
}

export function catchCell(race: Race, cell: Cell): Race {
  if (race.kind === "running" && race.lanes.some(l => l.flight.kind === "moving" && l.flight.cells.includes(cell))) {
    return { ...race, kind: "caught", cell };
  }
  return race;
}

export function changed({ frame, original }: Cell) {
  return frame.bytes.some((b, i) => b !== original[i]);
}
