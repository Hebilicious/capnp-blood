import { connect, type Frame, type Replay } from "../wire.ts";

export const steps = ["connect", "open album", "get photo"];
const calls: Readonly<Record<string, number>> = { Bootstrap: 1, "Call album": 2, "Call photo": 3 };

export type Cell = { readonly frame: Frame; readonly number: number | undefined };
type Flight = { readonly cells: readonly Cell[]; progress: number };
export type Status = { readonly done: boolean; readonly trips: number };

export class Lane {
  flight: Flight | undefined;
  private answered = 0;
  private trips = 0;
  private photo = false;
  private deliver;

  constructor(replay: Replay, pipelined: boolean) {
    const connection = connect(replay, pipelined);
    this.deliver = connection.deliver;
    this.flight = this.send(connection.start().frames);
  }

  get status(): Status {
    return { done: this.photo, trips: this.trips };
  }

  advance(fraction: number) {
    const batch = this.flight;
    if (batch === undefined) return;
    batch.progress += fraction;
    if (batch.progress < 1) return;
    if (batch.cells[0]?.frame.to === "client") this.trips++;
    this.flight = this.send(
      batch.cells.flatMap(({ frame }) => {
        const { frames, result, error } = this.deliver(frame);
        if (error) throw new Error(error);
        if (result === "photo") this.photo = true;
        if (frame.label === "Return") this.answered++;
        return frames;
      }),
    );
  }

  private send(frames: readonly Frame[]): Flight | undefined {
    if (frames.length === 0) return undefined;
    let reply = this.answered;
    const cells = frames.map(frame => ({
      frame, number: frame.label === "Return" ? ++reply : calls[frame.label],
    }));
    return { cells, progress: 0 };
  }
}

export const race = (replay: Replay) => [new Lane(replay, false), new Lane(replay, true)];
