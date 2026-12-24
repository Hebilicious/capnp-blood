import { sound } from "../sound.ts";
import { instantiate } from "../wire.ts";
import wasm from "../vein.wasm?url";
import { Heart } from "./heart.ts";
import { race, type Cell, type Lane, type Status } from "./race.ts";
import { renderer } from "./renderer.ts";
import { controls } from "./controls.ts";
import { clamp, Rope } from "./rope.ts";

export type View = {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  heart: HTMLElement;
  server: HTMLElement;
  cells: HTMLElement;
  report: (lanes: Status[]) => void;
};

export async function mount(view: View, signal: AbortSignal) {
  const { stage, canvas, heart, cells } = view;
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl) return;
  const replay = await instantiate(fetch(wasm, { signal }));
  if (signal.aborted) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let draw = renderer(gl);
  let lanes: Lane[] = [];
  const ropes = [new Rope(), new Rope()];
  const words = new Map<Cell, HTMLElement>();
  const beating = new Heart();
  let clock = 0;
  let rush = 0;
  let frame = 0;
  let previous = 0;
  let visible = false;
  const input = controls(view, ropes, signal, wake);

  function present() {
    view.report(lanes.map((lane) => lane.status));
    const live = new Set<Cell>();
    lanes.forEach(({ flight }, index) => {
      for (const cell of flight?.cells ?? []) {
        live.add(cell);
        if (words.has(cell) || cell.says === "") continue;
        const word = document.createElement("span");
        word.dataset.lane = String(index);
        word.textContent = cell.says;
        words.set(cell, word);
        cells.append(word);
      }
    });
    for (const [cell, word] of words) {
      if (live.has(cell)) continue;
      word.remove();
      words.delete(cell);
    }
  }

  function press() {
    beating.press();
    sound.pump();
    if (lanes.every((lane) => lane.done)) {
      lanes = race(replay);
      rush = 0;
      present();
    } else rush = Math.min(rush + 0.5, 2);
    wake();
  }

  function paint(now: number) {
    frame = 0;
    const dt = previous ? Math.min(.08, (now - previous) / 1000) : 0;
    previous = now;
    const still = motion.matches;
    clock += dt * (1 + rush) * 0.7;
    rush *= Math.exp(-0.9 * dt);
    if (!still) beating.update(dt);
    const time = still ? 0 : clock;
    heart.style.transform = still ? "" : `scale(${1 - beating.squeeze}) rotate(${beating.squeeze * -14}deg)`;
    const { size } = input;
    const duration = 1.4 + size.distance * 1.6;
    for (const lane of lanes) {
      const batch = lane.flight;
      lane.advance((dt * (1 + rush)) / duration);
      if (lane.flight === batch) continue;
      sound.tick();
      present();
    }
    draw.begin(size, time);
    ropes.forEach((rope, i) => {
      const grip = input.grip(rope);
      rope.update(size, i, time, dt, grip !== undefined, still);
      const wave = still ? (grip ?? -1) : beating.pulse;
      draw.vessel(rope, size, time, wave);
    });
    lanes.forEach(({ flight }, i) => {
      const rope = ropes[i]!;
      if (flight === undefined) return;
      const progress = still ? (Math.floor(flight.progress * 6) + .5) / 6 : flight.progress;
      const gap = Math.min(.175, Math.max(46, size.radius * 3.45) / size.span);
      const middle = (flight.cells.length - 1) / 2;
      const spacing = Math.min(gap, progress, 1 - progress);
      flight.cells.forEach((cell, j) => {
        const reply = cell.frame.to === "client";
        const pos = progress + spacing * (middle - j);
        const p = rope.at(reply ? 1 - pos : pos);
        const word = words.get(cell);
        if (word) {
          word.style.transform = `translate(${p.x}px,${p.y}px)`;
          word.style.opacity = String(clamp(Math.min(pos, 1 - pos) * 12 - 0.4, 0, 1));
        }
        const radius = size.radius * (cell.frame.label === "Finish" ? .67 : 1.66);
        draw.cell(p, radius, time * 2.7 + j * 2 + i, reply);
      });
    });
    if (!stage.hasAttribute("data-ready")) stage.dataset.ready = "";
    if (!still || lanes.some((lane) => lane.flight)) wake();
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
    else if (lanes.length === 0 && !motion.matches) press();
    else wake();
  });
  visibility.observe(stage);
  signal.addEventListener("abort", () => {
    pause();
    visibility.disconnect();
    draw.dispose();
  });
  return { press };
}
