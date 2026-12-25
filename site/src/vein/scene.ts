import { sound } from "../sound.ts";
import { instantiate } from "../wire.ts";
import wasm from "../vein.wasm?url";
import { pump } from "./pump.ts";
import { tube } from "./tube.ts";
import { Lane, type Cell, type Status } from "./lane.ts";
import { renderer } from "./renderer.ts";
import { controls } from "./controls.ts";
import { Rope } from "./rope.ts";

export type View = {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  pump: HTMLElement;
  server: HTMLElement;
  cells: HTMLElement;
  report: (status?: Status) => void;
};

export async function mount(view: View, pipelined: boolean, signal: AbortSignal) {
  const { stage, canvas, cells } = view;
  const gl = pipelined ? canvas.getContext("webgl2", { alpha: false, antialias: false }) : null;
  const context = pipelined ? null : canvas.getContext("2d");
  if (!gl && !context) return;
  const replay = await instantiate(fetch(wasm, { signal }));
  if (signal.aborted) return;
  let draw = gl ? renderer(gl) : tube(context!);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const button = pump(view.pump, motion, pipelined);
  let lane = new Lane(replay, pipelined);
  const ropes = pipelined ? [new Rope(), new Rope()] : [new Rope()];
  const words = new Map<Cell, HTMLElement>();
  let restartAt = 0;
  let clock = 0;
  let pulse = 2;
  let rush = 0;
  let frame = 0;
  let previous = 0;
  let visible = false;
  const input = controls(view, ropes, signal, wake);

  function present() {
    view.report(lane.status);
    for (const [cell, word] of words) {
      if (lane.cells.includes(cell)) continue;
      word.remove();
      words.delete(cell);
    }
    for (const cell of lane.cells) {
      if (words.has(cell) || !cell.number) continue;
      const word = document.createElement("span");
      word.hidden = true;
      if (cell.frame.to === "client") word.className = "reply";
      word.textContent = String(cell.number);
      words.set(cell, word);
      cells.append(word);
    }
  }

  function press() {
    if (gl?.isContextLost()) return;
    if (lane.status.done && performance.now() >= restartAt) {
      lane = new Lane(replay, pipelined);
      rush = 0;
    }
    const sent = lane.press();
    if (!sent && !pipelined) return button.refuse();
    if (sent && pipelined) while (lane.press());
    if (!sent) rush = Math.min(rush + .5, 4);
    button.pump();
    pulse = 0;
    present();
    wake();
  }

  function paint(now: number) {
    frame = 0;
    const dt = previous ? Math.min(.08, (now - previous) / 1000) : 0;
    previous = now;
    const still = motion.matches;
    clock += dt * .7;
    pulse += dt;
    const time = still ? 0 : clock;
    const { size } = input;
    const duration = (.7 + size.distance * .8) / (1 + rush);
    rush *= Math.exp(-.4 * dt);
    const gap = size.radius * (pipelined ? 3.65 : 2.5) / size.travel;
    const before = lane.status.answered;
    if (lane.advance(dt / duration, gap)) {
      const { answered, done } = lane.status;
      if (answered > before) {
        if (done) restartAt = performance.now() + 800;
        button.receive(done);
      } else sound.tick();
      present();
    }
    if (!pipelined) button.stroke(lane.cells.find(cell => cell.number), pulse);
    draw.begin(size, time);
    ropes.forEach((rope, i) => {
      const grip = input.grip(rope);
      rope.update(size, pipelined ? i : "tube", time, dt, still);
      const wave = still ? grip : i === 0 ? pulse / duration : undefined;
      draw.vessel(rope, size, time, wave ?? -1);
      const stream = pipelined ? lane.cells.filter(cell => cell.frame.to === (i ? "client" : "server")) : lane.cells;
      stream.forEach((cell, j) => {
        const word = words.get(cell);
        let pos = cell.progress;
        if (still) pos = .5 + ((stream.length - 1) / 2 - j) * gap;
        else if (!pipelined && word) pos = Math.max(0, pos);
        if (word) word.hidden = pos < 0;
        if (pos < 0) return;
        const reply = cell.frame.to === "client";
        const along = size.exit + (reply ? 1 - pos : pos) * size.travel;
        const p = rope.at((along - size.start) / size.span);
        if (word) word.style.transform = `translate(${p.x}px,${p.y}px)`;
        draw.cell(p, size.radius * (word ? 1.66 : .67), time * 2.7 + j * 2 + i, reply);
      });
    });
    if (!stage.hasAttribute("data-ready")) stage.dataset.ready = "";
    if (lane.cells.length || (!still && ropes.some(rope => rope.moving))) wake();
    else previous = 0;
  }

  function wake(resized = false) {
    if (!visible || document.hidden || gl?.isContextLost() || signal.aborted) return;
    if (stage.hasAttribute("data-paused")) delete stage.dataset.paused;
    if (resized) {
      cancelAnimationFrame(frame);
      paint(previous);
    } else if (!frame) frame = requestAnimationFrame(paint);
  }
  function pause() {
    stage.dataset.paused = "";
    cancelAnimationFrame(frame);
    previous = frame = 0;
  }

  canvas.addEventListener("webglcontextlost", e => {
    e.preventDefault();
    pause();
    delete stage.dataset.ready;
    view.report();
    stage.inert = true;
  }, { signal });
  canvas.addEventListener("webglcontextrestored", () => {
    if (!gl) return;
    draw = renderer(gl);
    stage.inert = false;
    present();
    wake();
  }, { signal });
  document.addEventListener("visibilitychange", () => document.hidden ? pause() : wake(), { signal });
  motion.addEventListener("change", () => wake(), { signal });
  const visibility = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    if (!visible) pause();
    else wake();
  });
  present();
  visibility.observe(stage);
  signal.addEventListener("abort", () => {
    pause();
    visibility.disconnect();
    if ("dispose" in draw) draw.dispose();
  });
  return { press };
}
