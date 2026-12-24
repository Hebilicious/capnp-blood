import { sound } from "../sound.ts";
import { instantiate } from "../wire.ts";
import wasm from "../vein.wasm?url";
import { Heart } from "./heart.ts";
import { catchCell, changed, over, pump, speech, type Cell, type Race, type Status } from "./race.ts";
import { renderer } from "./renderer.ts";
import { controls } from "./controls.ts";
import { Rope } from "./rope.ts";

export type View = {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  heart: HTMLElement;
  server: HTMLElement;
  cells: HTMLElement;
  report: (lanes: Status[]) => void;
  inspect: (cell: Cell) => void;
};

export async function mount(view: View, signal: AbortSignal) {
  const { stage, canvas, heart, cells } = view;
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl) return;
  const replay = await instantiate(fetch(wasm, { signal }));
  if (signal.aborted) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let draw = renderer(gl);
  let race: Race = { kind: "idle" };
  const ropes = [new Rope(), new Rope()];
  const targets = new Map<Cell, HTMLButtonElement>();
  const beating = new Heart();
  let clock = 0;
  let rush = 0;
  let frame = 0;
  let previous = 0;
  let visible = false;
  const input = controls(view, ropes, signal, wake);

  function present() {
    if (race.kind === "idle") return;
    view.report(race.lanes.map((lane) => lane.status));
    const live = new Set<Cell>();
    race.lanes.forEach(({ flight }, index) => {
      if (flight.kind !== "moving") return;
      for (const [j, cell] of flight.cells.entries()) {
        live.add(cell);
        if (targets.has(cell)) continue;
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.lane = String(index);
        const from = `${index ? "all at once" : "one at a time"}, ${j + 1} of ${flight.cells.length}`;
        button.setAttribute("aria-label", `Catch ${cell.says ? `“${cell.says}”` : cell.frame.label}, ${from}`);
        const words = document.createElement("span");
        words.textContent = cell.says;
        button.append(words);
        // A cell moves far enough during a press to miss the click, so the press itself stops it.
        button.addEventListener("pointerdown", (e) => {
          if (e.button !== 0) return;
          race = catchCell(race, cell);
          button.setPointerCapture(e.pointerId);
        });
        button.addEventListener("pointercancel", release);
        button.addEventListener("pointerup", (e) => {
          if (document.elementFromPoint(e.clientX, e.clientY) !== button) release();
        });
        button.addEventListener("click", () => {
          race = catchCell(race, cell);
          if (race.kind === "caught") view.inspect(cell);
        });
        button.addEventListener("blur", wake);
        targets.set(cell, button);
        cells.append(button);
      }
    });
    for (const [cell, button] of targets) {
      if (live.has(cell)) continue;
      button.remove();
      targets.delete(cell);
    }
  }

  function press() {
    beating.press();
    sound.pump();
    if (over(race)) {
      race = pump(replay);
      rush = 0;
      present();
    } else rush = Math.min(rush + 0.7, 2.8);
    wake();
  }

  function release() {
    if (race.kind !== "caught") return;
    const { cell } = race;
    const words = targets.get(cell)?.firstElementChild;
    if (words) words.textContent = speech(cell);
    race = { kind: "running", lanes: race.lanes };
    heart.focus({ preventScroll: true });
    wake();
  }

  function paint(now: number) {
    frame = 0;
    const dt = previous ? Math.min(.08, (now - previous) / 1000) : 0;
    previous = now;
    const paused = race.kind === "caught" || cells.contains(document.activeElement);
    const still = motion.matches;
    if (!paused) {
      clock += dt * (1 + rush);
      rush *= Math.exp(-0.9 * dt);
      if (!still) beating.update(dt);
    }
    const time = still ? 0 : clock;
    heart.style.transform = still ? "" : `scale(${1 - beating.squeeze}) rotate(${beating.squeeze * -14}deg)`;
    const lanes = race.kind === "idle" ? [] : race.lanes;
    const { size } = input;
    const duration = .86 + size.distance * .99;
    if (!paused) {
      for (const [i, lane] of lanes.entries()) {
        const batch = lane.flight;
        lane.advance((dt * (1 + rush)) / duration);
        if (lane.flight !== batch) {
          if (lane.flight.kind === "clot") {
            sound.clot();
            if (!still) ropes[i]!.pull(lane.flight.at === "client" ? .1 : .9, size.radius * 2);
          } else sound.tick();
          present();
        }
      }
    }
    draw.begin(size, time);
    ropes.forEach((rope, i) => {
      const grip = input.grip(rope);
      rope.update(size, i, time, paused ? 0 : dt, grip !== undefined, still);
      const wave = still ? (grip ?? -1) : beating.pulse;
      draw.vessel(rope, size, time, wave, lanes[i]?.flight.kind === "clot");
    });
    lanes.forEach(({ flight }, i) => {
      const rope = ropes[i]!;
      if (flight.kind === "clot") {
        const center = flight.at === "client" ? .24 : .82;
        for (let j = -2; j <= 2; j++) {
          draw.cell(rope.at(center + j * .021), size.radius * (1.3 - .15 * Math.abs(j)), j * 4 - 1, false, true);
        }
      }
      if (flight.kind !== "moving") return;
      const progress = still ? (Math.floor(flight.progress * 6) + .5) / 6 : flight.progress;
      const gap = Math.min(.175, Math.max(46, size.radius * 3.45) / size.span);
      const middle = (flight.cells.length - 1) / 2;
      const spacing = Math.min(gap, progress, 1 - progress);
      flight.cells.forEach((cell, j) => {
        const reply = cell.frame.to === "client";
        const pos = progress + spacing * (middle - j);
        const p = rope.at(reply ? 1 - pos : pos);
        const button = targets.get(cell)!;
        button.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`;
        const radius = size.radius * (cell.frame.label === "Finish" ? .67 : 1.66);
        draw.cell(p, radius, time * 2.7 + j * 2 + i, reply, changed(cell));
      });
    });
    if (!stage.hasAttribute("data-ready")) stage.dataset.ready = "";
    if (!paused && (!still || targets.size)) wake();
    else previous = 0;
  }

  function wake() {
    if (!frame && visible && !document.hidden && !gl?.isContextLost() && !signal.aborted) frame = requestAnimationFrame(paint);
  }
  function pause() {
    cancelAnimationFrame(frame);
    previous = frame = 0;
  }

  canvas.addEventListener("webglcontextlost", e => {
    e.preventDefault();
    pause();
    delete stage.dataset.ready;
  }, { signal });
  canvas.addEventListener("webglcontextrestored", () => {
    draw = renderer(gl);
    wake();
  }, { signal });
  document.addEventListener("visibilitychange", () => document.hidden ? pause() : wake(), { signal });
  motion.addEventListener("change", wake, { signal });
  const visibility = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    if (!visible) pause();
    else if (race.kind === "idle" && !motion.matches) press();
    else wake();
  });
  visibility.observe(stage);
  signal.addEventListener("abort", () => {
    pause();
    visibility.disconnect();
    draw.dispose();
  });
  return { press, release, pluck: input.pluck };
}
