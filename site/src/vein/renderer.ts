import vertex from "./vein.vert?raw";
import fragment from "./vein.frag?raw";
import { segments, type Layout, type Point, type Rope } from "./rope.ts";

function disc() {
  const vertices = [];
  const rings = 28;
  const sides = 44;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j <= sides; j++) {
      const x = Math.cos(2 * Math.PI * j / sides);
      const y = Math.sin(2 * Math.PI * j / sides);
      for (const k of [i, i + 1]) {
        const r = Math.sin(Math.PI * k / rings);
        const h = Math.cos(Math.PI * k / rings);
        const thickness = .14 + r * r * (.81 - .36 * r * r);
        const normal = r * (thickness - h * h * (1.62 - 1.44 * r * r));
        vertices.push(r * x, r * y, h * thickness, normal * x, normal * y, h);
      }
    }
  }
  return new Float32Array(vertices);
}

export function renderer(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "error");
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "WebGL unavailable");
  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const screen = uniform("screen"), clock = uniform("clock"), scale = uniform("scale");
  const pose = uniform("pose"), shape = uniform("shape");
  const pale = uniform("pale"), wave = uniform("wave");
  const mesh = disc();
  const staticBuffer = gl.createBuffer();
  const dynamicBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, staticBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  const bind = (data?: Float32Array) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, data ? dynamicBuffer : staticBuffer);
    if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  };
  const strip = new Float32Array((segments + 1) * 12);
  const drops = new Float32Array(450 * 6);
  gl.clearColor(.035, .035, .035, 1);
  return {
    begin({ width, height }: Layout, time: number) {
      const ratio = Math.min(devicePixelRatio, 1.5);
      const w = Math.round(width * ratio), h = Math.round(height * ratio);
      if (gl.canvas.width !== w || gl.canvas.height !== h) {
        gl.canvas.width = w;
        gl.canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.uniform2f(screen, width, height);
      gl.uniform1f(scale, ratio);
      gl.uniform1f(clock, time);
    },
    vessel(rope: Rope, size: Layout, time: number, pulse: number) {
      const { path } = rope;
      let n = 0;
      for (let i = 0; i <= segments; i++) {
        const a = path[Math.max(0, i - 1)]!, b = path[Math.min(segments, i + 1)]!;
        const dx = b.x - a.x, dy = b.y - a.y;
        const t = i / segments;
        const beat = .23 / (1 + ((t - pulse) * 15) ** 2);
        const bulge = 1 + .08 * Math.sin(18 * t + time) + .05 * Math.sin(39 * t - time) + beat;
        const width = size.radius * bulge / Math.hypot(dx, dy);
        for (const side of [-1.4, 1.4]) {
          strip[n++] = path[i]!.x - dy * width * side;
          strip[n++] = path[i]!.y + dx * width * side;
          strip[n++] = 0;
          strip[n++] = t;
          strip[n++] = side;
          strip[n++] = 0;
        }
      }
      gl.uniform1i(shape, 0);
      gl.uniform1f(wave, pulse);
      bind(strip);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, strip.length / 6);
      let seed = rope.path[0]!.y < size.cross ? 113 : 145;
      const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      n = 0;
      const count = Math.min(drops.length / 6, Math.ceil(size.span * .74));
      for (let i = 0; i < count; i++) {
        const t = (random() + time * .034 * random()) % 1;
        const p = rope.at(t);
        const outside = i % 2 === 0;
        const offset = (random() - .5) * size.radius * (outside ? 11 : 1.6);
        const diameter = 1 + random() ** 9 * Math.min(size.radius * .28, outside ? 5 : 3);
        const tint = random() ** 5;
        const brightness = random() * (outside ? .88 : .69);
        if (Math.abs(p.y + offset - size.cross) < Math.max(18, size.digit * 1.4)) continue;
        drops[n++] = p.x;
        drops[n++] = p.y + offset;
        drops[n++] = diameter;
        drops[n++] = tint;
        drops[n++] = brightness;
        drops[n++] = 0;
      }
      gl.uniform1i(shape, 2);
      bind(drops);
      gl.drawArrays(gl.POINTS, 0, n / 6);
    },
    cell(p: Point, radius: number, angle: number, reply: boolean) {
      gl.enable(gl.DEPTH_TEST);
      gl.uniform1i(shape, 1);
      gl.uniform1f(pale, +reply);
      gl.uniform4f(pose, p.x, p.y, radius, angle);
      bind();
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, mesh.length / 6);
    },
    dispose() {
      gl.deleteBuffer(staticBuffer);
      gl.deleteBuffer(dynamicBuffer);
      gl.deleteProgram(program);
    },
  };
}
