export const segments = 96;
const { sin, PI } = Math;
export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi));

export type Point = { x: number; y: number };
export type Layout = ReturnType<typeof layout>;

export function layout(stage: HTMLElement, pump: HTMLElement, server: HTMLElement, distance: number, single: boolean) {
  const { width, height } = stage.getBoundingClientRect();
  const cross = height / 2;
  const start = pump.offsetLeft + pump.offsetWidth * (single ? .99 : .71);
  const span = server.offsetLeft + server.offsetWidth * .15 - start;
  const exit = single ? start : pump.offsetLeft + pump.offsetWidth * .95;
  const travel = server.offsetLeft + server.offsetWidth * .045 - exit;
  const radius = Math.max(4.6, Math.min(cross * .168, travel * .068, (cross - 15) / 3.45));
  const digit = Math.max(12, radius * 1.42);
  const drag = width * .15;
  return {
    width, height, pump: pump.offsetWidth, server: server.offsetWidth,
    start, span, radius, distance, cross, digit, exit, travel, drag,
  };
}

export class Rope {
  private settling = 0;
  private grip: { t: number; amount: number } | undefined;
  get moving() { return this.settling > 0; }
  private displacement = new Float32Array(segments + 1);
  private velocity = new Float32Array(segments + 1);
  readonly path = Array.from({ length: segments + 1 }, () => ({ x: 0, y: 0 }));

  pull(t: number, amount: number) {
    this.settling = 4;
    this.grip = { t, amount };
  }

  release() { this.grip = undefined; }

  private follow({ t, amount }: { t: number; amount: number }, dt: number) {
    const ease = 1 - Math.exp(-15 * dt);
    for (let i = 1; i < segments; i++) {
      const u = i / segments;
      const s = u < t ? u / t : (1 - u) / (1 - t);
      this.displacement[i]! += (amount * s * s * (3 - 2 * s) - this.displacement[i]!) * ease;
      this.velocity[i] = 0;
    }
  }

  private integrate(dt: number, tension: number) {
    const y = this.displacement;
    const v = this.velocity;
    const speed = (1 + tension * .8) * segments;
    const steps = Math.ceil(dt * speed * 1.1);
    const h = dt / steps;
    for (let step = 0; step < steps; step++) {
      for (let i = 1; i < segments; i++) {
        const curvature = y[i - 1]! + y[i + 1]! - 2 * y[i]!;
        v[i] = (v[i]! + curvature * speed * speed * h) * (1 - 3 * h);
      }
      for (let i = 1; i < segments; i++) y[i] = y[i]! + v[i]! * h;
    }
  }

  update(size: Layout, lane: number | "tube", time: number, dt: number, still: boolean) {
    if (this.grip) this.follow(this.grip, dt);
    else if (this.moving && dt) {
      this.settling -= dt;
      this.integrate(dt, size.distance);
    }
    const { start, span, pump, server, cross, distance } = size;
    const sign = lane ? 1 : -1;
    const amplitude = cross * (.105 - distance * .045);
    const margin = size.radius * 1.7;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      this.path[i]!.x = start + span * t;
      if (lane === "tube") {
        const u = Math.min(t / (.3 + .22 * distance), 1);
        const bend = pump * .28125 * (1 - u) ** 2 * (1 + 2.75 * u);
        const y = cross + bend + (still ? 0 : this.displacement[i]!);
        this.path[i]!.y = clamp(y, margin, size.height - margin);
        continue;
      }
      const bow = sin(PI * t) ** 1.65;
      const base = (1 - t) * pump * .2 + t * server * .345;
      const wave = sin(t * 3.16 * PI + lane * 1.9 + time * .33) + .16 * sin(t * 6 * PI - time * .62);
      const arc = base + bow * (cross * .64 - base + amplitude * wave);
      const middle = margin + (1 - (1 - bow) ** 3) * Math.max(15, size.digit);
      const offset = sign * clamp(arc + (still ? 0 : sign * this.displacement[i]!), middle, cross - margin);
      this.path[i]!.y = cross + offset;
    }
  }

  at(t: number) {
    const index = clamp(t, 0, 1) * segments;
    const i = Math.min(Math.floor(index), segments - 1);
    const a = this.path[i]!;
    const b = this.path[i + 1]!;
    return { x: a.x + (b.x - a.x) * (index - i), y: a.y + (b.y - a.y) * (index - i) };
  }
}
