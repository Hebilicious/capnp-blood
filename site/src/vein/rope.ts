export const segments = 96;
const { sin, PI } = Math;
export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi));

export type Point = { x: number; y: number };
export type Layout = ReturnType<typeof layout>;

export function layout(width: number, height: number, distance: number) {
  const vertical = width < 620;
  const length = vertical ? height : width;
  const cross = (vertical ? width : height) / 2;
  const heart = Math.min(length * .246, 360, vertical ? Infinity : height * .7);
  const server = Math.min(length * .153, 220, vertical ? Infinity : height * .5);
  const start = heart * .71;
  const end = length - server * (vertical ? 1.16 : 1.02) - (1 - distance) * length * .34;
  const span = end + server * .15 - start;
  const radius = Math.min(29, length * .025, vertical ? Infinity : height * .07);
  const point = (along: number, offset: number) => vertical
    ? { x: cross + offset, y: along }
    : { x: along, y: cross + offset };
  return { vertical, width, height, heart, server, start, end, span, radius, distance, cross, point };
}

export class Rope {
  private displacement = new Float32Array(segments + 1);
  private velocity = new Float32Array(segments + 1);
  readonly path = Array.from({ length: segments + 1 }, () => ({ x: 0, y: 0 }));

  pull(t: number, amount: number) {
    for (let i = 1; i < segments; i++) {
      const u = i / segments;
      this.displacement[i] = amount * (u < t ? u / t : (1 - u) / (1 - t));
      this.velocity[i] = 0;
    }
  }

  private integrate(dt: number, tension: number) {
    const y = this.displacement;
    const v = this.velocity;
    const speed = (2.6 + tension * 2.7) * segments;
    const steps = Math.ceil(dt * speed * 1.1);
    const h = dt / steps;
    for (let step = 0; step < steps; step++) {
      for (let i = 1; i < segments; i++) {
        const curvature = y[i - 1]! + y[i + 1]! - 2 * y[i]!;
        v[i] = (v[i]! + curvature * speed * speed * h) * (1 - 5 * h);
      }
      for (let i = 1; i < segments; i++) y[i] = y[i]! + v[i]! * h;
    }
  }

  update(size: Layout, lane: number, time: number, dt: number, held: boolean, still: boolean) {
    if (!held && !still && dt) this.integrate(dt, size.distance);
    const { start, span, heart, server, cross, point, distance } = size;
    const sign = lane ? 1 : -1;
    const amplitude = Math.min(cross * .24, span * .1) * (1.35 - distance);
    const bend = cross * .17 + amplitude * 1.16;
    // Room outside the vessel for a cell, its word and the caption.
    const room = cross - heart * .13 - size.radius * 1.66 - 72;
    const slack = size.vertical ? 1 : clamp(room / bend, 0, 1);
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const bow = sin(PI * t) ** 1.5;
      const base = sign * ((1 - t) * heart * .16 + t * server * .345);
      const wave = sin(t * 3.16 * PI + lane * 1.9 + time * .33) + .16 * sin(t * 6 * PI - time * .62);
      const offset = base + slack * bow * (sign * cross * .17 + amplitude * wave) + (still ? 0 : this.displacement[i]!);
      this.path[i] = point(start + span * t, offset);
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
