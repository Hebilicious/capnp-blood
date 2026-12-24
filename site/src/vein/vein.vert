#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 detail;
uniform vec2 screen;
uniform vec4 pose;
uniform int shape;
uniform float scale;
out vec3 surface;
flat out vec3 drop;

mat2 rotate(float angle) {
  float c = cos(angle), s = sin(angle);
  return mat2(c, s, -s, c);
}
void main() {
  vec3 p = position;
  surface = detail;
  if (shape == 1) {
    mat2 tilt = rotate(.78 + .52 * sin(pose.w));
    mat2 roll = rotate(.65 * pose.w);
    p.yz = tilt * p.yz;
    surface.yz = tilt * surface.yz;
    p.xy = roll * p.xy;
    surface.xy = roll * surface.xy;
    p.xy = pose.xy + pose.z * p.xy;
  }
  gl_PointSize = position.z * scale;
  drop = vec3(vec2(position.x, screen.y - position.y) * scale, gl_PointSize);
  gl_Position = vec4((p.xy / screen * 2. - 1.) * vec2(1., -1.), -.5 * p.z, 1.);
  if (shape == 2) gl_Position.z = 0.;
}
