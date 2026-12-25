import type { Layout, Point, Rope } from "./rope.ts";

export function tube(context: CanvasRenderingContext2D) {
  const { canvas } = context;
  let path = new Path2D();
  return {
    begin({ width, height }: Layout) {
      const ratio = Math.min(devicePixelRatio, 2);
      const w = Math.round(width * ratio), h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
    },
    vessel(rope: Rope, { radius }: Layout) {
      path = new Path2D();
      for (const p of rope.path) path.lineTo(p.x, p.y);
      context.lineCap = "round";
      context.lineJoin = "round";
      const stroke = (color: string, width: number) => {
        context.strokeStyle = color;
        context.lineWidth = radius * width;
        context.stroke(path);
      };
      stroke("#e0d9cc", .92);
      stroke("#56534f", .79);
      stroke("#141414", .58);
      context.save();
      context.translate(0, -radius * .29);
      stroke("#fff8ef", .1);
      context.restore();
    },
    cell({ x, y }: Point, r: number, _angle: number, reply: boolean) {
      const trail = context.createLinearGradient(x, 0, x + (reply ? 4 : -4) * r, 0);
      trail.addColorStop(0, "transparent");
      trail.addColorStop(.22, reply ? "#fff1dc" : "#ff193d");
      trail.addColorStop(1, "transparent");
      context.strokeStyle = trail;
      context.lineWidth = r * .3;
      context.stroke(path);
      const tint = context.createRadialGradient(x - r * .37, y - r * .55, 0, x, y, r);
      tint.addColorStop(0, "#fff7e8");
      tint.addColorStop(.24, reply ? "#fff2d9" : "#ff2949");
      tint.addColorStop(.84, reply ? "#a3998a" : "#a10024");
      tint.addColorStop(1, reply ? "#fff6e8" : "#ff5463");
      context.fillStyle = tint;
      context.beginPath();
      context.arc(x, y, r, 0, Math.PI * 2);
      context.fill();
    },
  };
}
