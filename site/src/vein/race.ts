import { connect, type Frame, type Replay } from "../wire.ts";

export const steps = ["connect", "open album", "get photo"];
const answers = ["connected", "album", "photo"];
const calls: Readonly<Record<string, number>> = { Bootstrap: 0, "Call album": 1, "Call photo": 2 };

export type Cell = { readonly frame: Frame; readonly says: string };
type Flight = { readonly cells: readonly Cell[]; progress: number };
export type Status = { readonly asked: number; readonly answered: number; readonly trips: number };

export class Lane {
  flight: Flight | undefined;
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
    const { asked, answered, trips } = this;
    return { asked, answered, trips };
  }

  get done() {
    return this.answered === steps.length;
  }

  advance(fraction: number) {
    const batch = this.flight;
    if (batch === undefined) return;
    batch.progress += fraction;
    if (batch.progress < 1) return;
    if (batch.cells[0]?.frame.to === "client") this.trips++;
    this.flight = this.send(
      batch.cells.flatMap(({ frame }) => {
        const { frames } = this.deliver(frame);
        if (frame.label === "Return") this.answered++;
        return frames;
      }),
    );
  }

  private send(frames: readonly Frame[]): Flight | undefined {
    if (frames.length === 0) return undefined;
    let reply = this.answered;
    const cells = frames.map((frame) => {
      const call = calls[frame.label];
      if (call !== undefined) this.asked = call + 1;
      const says = call !== undefined ? steps[call] : frame.label === "Return" ? answers[reply++] : undefined;
      return { frame, says: says ?? "" };
    });
    return { cells, progress: 0 };
  }
}

export const race = (replay: Replay) => [new Lane(replay, false), new Lane(replay, true)];
