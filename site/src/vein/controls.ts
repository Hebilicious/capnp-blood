import { sound } from "../sound.ts";
import { clamp, layout, type Rope } from "./rope.ts";
import type { View } from "./scene.ts";

type Gesture =
  | { kind: "free" }
  | { kind: "drag"; pointer: number; origin: number; distance: number }
  | { kind: "pluck"; pointer: number; origin: number; rope: Rope; t: number };

export function controls({ stage, canvas, server, pump }: View, ropes: Rope[], signal: AbortSignal, wake: (resize?: boolean) => void) {
  let gesture: Gesture = { kind: "free" };
  let distance = .82;
  let size: ReturnType<typeof layout>;

  function measure(resized = false) {
    stage.style.setProperty("--distance", String(distance));
    size = layout(stage, pump, server, distance, ropes.length === 1);
    stage.style.setProperty("--digit", size.digit + "px");
    server.setAttribute("aria-valuenow", String(Math.round(distance * 100)));
    wake(resized);
  }

  function position(e: PointerEvent) {
    const rect = stage.getBoundingClientRect();
    const t = (e.clientX - rect.left - size.start) / size.span;
    if (t < 0 || t > 1) return;
    const offset = e.clientY - rect.top;
    const rope = ropes.find(r => {
      const p = r.at(t);
      return Math.abs(p.y - offset) < Math.max(22, size.radius + 10);
    });
    if (rope) return { rope, t };
  }
  stage.addEventListener("pointerdown", e => {
    if (gesture.kind !== "free" || e.button !== 0) return;
    if (server.contains(e.target as Node)) {
      gesture = { kind: "drag", pointer: e.pointerId, origin: e.clientX, distance };
    } else {
      if (e.target !== canvas) return;
      const hit = position(e);
      if (!hit) return;
      gesture = { kind: "pluck", pointer: e.pointerId, origin: e.clientY, ...hit };
      hit.rope.pull(hit.t, size.radius);
      wake();
    }
    stage.setPointerCapture(e.pointerId);
  }, { signal });

  stage.addEventListener("pointermove", e => {
    if (gesture.kind === "free") {
      canvas.style.cursor = position(e) ? "grab" : "";
    } else if (gesture.pointer === e.pointerId) {
      if (gesture.kind === "drag") {
        distance = clamp(gesture.distance + (e.clientX - gesture.origin) / size.drag, 0, 1);
        measure();
      } else {
        gesture.rope.pull(gesture.t, clamp(size.radius + e.clientY - gesture.origin, -size.cross * .5, size.cross * .5));
        wake();
      }
    }
  }, { signal });
  stage.addEventListener("lostpointercapture", e => {
    if (gesture.kind === "free" || gesture.pointer !== e.pointerId) return;
    if (gesture.kind === "pluck") {
      gesture.rope.release();
      sound.pluck(distance);
    }
    gesture = { kind: "free" };
    wake();
  }, { signal });
  server.addEventListener("keydown", e => {
    const moves: Record<string, number> = { ArrowLeft: -.05, ArrowUp: -.05, ArrowRight: .05, ArrowDown: .05, Home: -1, End: 1 };
    const delta = moves[e.key];
    if (delta === undefined) return;
    e.preventDefault();
    distance = clamp(distance + delta, 0, 1);
    measure();
  }, { signal });

  const resize = new ResizeObserver(() => measure(true));
  resize.observe(stage);
  signal.addEventListener("abort", () => resize.disconnect());
  measure();

  return {
    get size() { return size; },
    grip(rope: Rope) {
      return gesture.kind === "pluck" && gesture.rope === rope ? gesture.t : undefined;
    },
  };
}
