#version 300 es
precision highp float;
precision highp int;
in vec3 surface;
flat in vec3 drop;
out vec4 pixel;
uniform int shape;
uniform float clock;
uniform float cold;
uniform float infected;
uniform float pale;
uniform float wave;

const vec3 ink = vec3(.93, .035, .17);
const vec3 paper = vec3(1., .94, .85);
float square(float x) { return x*x; }
float streak(float x, float w) { return 1. / (1. + square(x / w)); }
float grain(vec2 p) {
  return fract(52.982 * fract(dot(p, vec2(.06711056, .00583715))));
}

vec3 vessel() {
  float x = surface.x;
  float r = surface.y;
  float edge = abs(r);
  float glint = .5 + .5 * sin(x * 19. + clock);
  float band = sin(45. * x - clock * 2.) * .018 + sin(19. * x + 3.) * .025;
  float flash = streak(x - wave, .06);
  if (edge > 1.) return ink * (.19 + .4 * flash) * square(1. - (edge-1.) * 2.5);
  float flow = sin(x * 42. - clock * 3. + r * 8.);
  float filament = sin(95. * (r + .075 * flow) + 11. * x);
  float shade = .055 + .032 * flow + .022 * filament + .12 * glint;
  shade += .52 * pow(edge, 3.) + .24 * streak(r - .65 + band, .2);
  shade += .29 * streak(r + .53 - band, .11) + .32 * flash;
  float spec = streak(r + .71 + band, .085) * (.18 + .53 * glint);
  spec += streak(r + .75 + band, .023) * (.43 + .38 * sin(31. * x + clock));
  spec += .62 * streak(edge - .97, .021) + .23 * streak(r - .84 + band, .042);
  spec += .23 * streak(r + .4 + band, .012) * glint;
  return ink * shade + paper * spec;
}

vec3 cell(float noise) {
  vec3 n = normalize(surface);
  float light = max(0., dot(n, normalize(vec3(-.44, -.68, .6))));
  float rim = pow(1. - abs(n.z), 2.);
  float gloss = max(0., dot(n, normalize(vec3(-.3, -.5, .84))));
  float spec = 1.35 * pow(gloss, 42.) + .75 * pow(gloss, 8.);
  vec3 pigment = mix(ink, paper * .68, pale);
  vec3 c = pigment * (.28 + 1.04 * light + .86 * rim) + paper * (spec + .42 * rim);
  return mix(c, c * .26 + paper * step(.84, noise) + ink * rim, infected);
}

void main() {
  vec2 p = gl_FragCoord.xy;
  float noise = grain(p);
  float dots = sin((p.x+p.y)*1.62) * sin((p.y-p.x)*1.62);
  vec3 c;
  if (shape == 0) {
    c = vessel();
    c = mix(c, vec3(dot(c, vec3(.26,.46,.28))), cold);
  } else if (shape == 1) {
    c = cell(noise);
  } else {
    vec2 q = (gl_FragCoord.xy - drop.xy) * vec2(2., -2.) / max(1.,drop.z);
    if (dot(q,q) > 1.) discard;
    c = mix(ink, paper, surface.x) * surface.y + paper * streak(length(q+.35), .22);
  }
  float level = max(c.r, c.g);
  c += (noise - .5 + .34 * dots) * min(shape == 1 ? .35 : .54, 1.8 * level);
  pixel = vec4(max(c, vec3(.035)), 1.);
}
