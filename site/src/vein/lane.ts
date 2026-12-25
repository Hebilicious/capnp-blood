import { connect, type Frame, type Replay } from "../wire.ts";

export const steps = ["connect", "open album", "get photo"];

/** `number` is the step a cell asks for or answers. A `Finish` has none. */
export type Cell = { readonly frame: Frame; readonly number: number | undefined; readonly trip: number; progress: number };
export type Status = {
  readonly ready: boolean;
  readonly sent: number;
  readonly answered: number;
  readonly trips: number;
  readonly done: boolean;
};

/** One connection. A call waits for a press, and whatever the library wrote after it waits behind it. */
export class Lane {
  cells: Cell[] = [];
  private held: Frame[] = [];
  private sent = 0;
  private answered = 0;
  private trips = 0;
  private finished = 0;
  private done = false;
  private deliver;

  constructor(replay: Replay, pipelined: boolean) {
    const connection = connect(replay, pipelined);
    this.deliver = connection.deliver;
    this.held.push(...connection.start().frames);
  }

  get status(): Status {
    const { sent, answered, trips, done } = this;
    return { ready: this.held.length > 0, sent, answered, trips, done };
  }

  /** Sends the next call. False when the library has none, because it needs an answer first. */
  press() {
    const frame = this.held.shift();
    if (!frame) return false;
    this.trips = this.finished + 1;
    this.cells.push({ frame, number: ++this.sent, trip: this.trips, progress: 0 });
    this.flush();
    return true;
  }

  private flush() {
    while (this.held[0]?.label === "Finish") {
      this.cells.push({ frame: this.held.shift()!, number: undefined, trip: this.trips, progress: 0 });
    }
  }

  /** Moves every cell by a fraction of the way, at least `gap` behind the one ahead of it. */
  advance(fraction: number, gap = 0) {
    const ahead = { client: Infinity, server: Infinity };
    for (const cell of this.cells) {
      cell.progress = Math.min(cell.progress + fraction, ahead[cell.frame.to] - gap);
      ahead[cell.frame.to] = cell.progress;
    }
    const arrived = this.cells.filter(cell => cell.progress >= 1);
    this.cells = this.cells.filter(cell => cell.progress < 1);
    arrived.forEach(cell => this.arrive(cell));
    return arrived.length > 0;
  }

  private arrive({ frame, number, trip }: Cell) {
    const { frames, result, error } = this.deliver(frame);
    if (error) throw new Error(error);
    if (frame.to === "client") {
      this.answered++;
      this.finished = Math.max(this.finished, trip);
    }
    if (result === "photo") this.done = true;
    for (const next of frames) {
      if (next.to === "client") this.cells.push({ frame: next, number, trip, progress: 0 });
      else this.held.push(next);
    }
    this.flush();
  }
}
