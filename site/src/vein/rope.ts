export const segments = 96;
const { sin, PI } = Math;
export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi));

export type Point = { x: number; y: number };
export type Layout = ReturnType<typeof layout>;

export function layout(stage: HTMLElement, heart: HTMLElement, server: HTMLElement, distance: number) {
  const { width, height } = stage.getBoundingClientRect();
  const vertical = width < height;
  const cross = (vertical ? width : height) / 2;
  const start = heart.offsetWidth * (vertical ? .82 : .71);
  const end = vertical ? server.offsetTop : server.offsetLeft;
  const span = end + server.offsetWidth * .15 - start;
  const radius = Math.max(7, Math.min(cross * .17, span * .058));
  const digit = Math.max(12, radius * 1.36);
  const clearOfHeart = (vertical ? heart.offsetHeight : heart.offsetWidth) + digit * .6;
  const clearOfServer = end - digit * .6;
  const point = (along: number, offset: number) => vertical
    ? { x: cross + offset, y: along }
    : { x: along, y: cross + offset };
  return {
    vertical, width, height, heart: heart.offsetWidth, server: server.offsetWidth,
    start, span, radius, distance, cross, point, digit, clearOfHeart, clearOfServer,
  };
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
    const amplitude = cross * (.2 - distance * .1) * Math.min(1, time);
    const margin = size.radius * 1.78;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const bow = sin(PI * t) ** 1.5;
      const base = (1 - t) * heart * .16 + t * server * .345;
      const wave = sin(t * 3.16 * PI + lane * 1.9 + time * .33) + .16 * sin(t * 6 * PI - time * .62);
      const arc = base + bow * (cross * .56 - base + amplitude * wave);
      const offset = sign * clamp(arc + (still ? 0 : sign * this.displacement[i]!), margin, cross - margin);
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
