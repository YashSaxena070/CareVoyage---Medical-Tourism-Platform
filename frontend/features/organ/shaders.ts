/** The programs for the graphics card. Colours are calculated in linear light and turned into screen colours at the very end. */

const NOISE = `
float hash(ivec3 p) {
  uvec3 q = uvec3(p) * uvec3(1597334673u, 3812015801u, 2798796415u);
  return float((q.x ^ q.y ^ q.z) * 1597334673u) * (1. / 4294967295.);
}
float noise(vec3 x) {
  ivec3 i = ivec3(floor(x));
  vec3 f = fract(x);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(mix(hash(i), hash(i + ivec3(1, 0, 0)), f.x), mix(hash(i + ivec3(0, 1, 0)), hash(i + ivec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + ivec3(0, 0, 1)), hash(i + ivec3(1, 0, 1)), f.x), mix(hash(i + ivec3(0, 1, 1)), hash(i + ivec3(1, 1, 1)), f.x), f.y),
    f.z);
}`;

const CAMERA = `
uniform mat3 uTurn;
uniform vec3 uShift;
uniform vec4 uLens;
vec4 onScreen(vec3 view) {
  return vec4(view.xy * uLens.xy + uShift.xy * -view.z, view.z * uLens.z + uLens.w, -view.z);
}`;

export const MESH_VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec2 aNormal;
layout(location = 2) in vec4 aColor;
layout(location = 3) in vec4 aExtra;
uniform float uUnit;
uniform float uScale;
/** How far a beat draws the parts with a weight towards the core. */
uniform float uBeat;
uniform vec3 uCore;
${CAMERA}
out vec3 vPoint;
out vec3 vView;
out vec3 vNormal;
out vec4 vColor;
out vec4 vExtra;

vec3 unfold(vec2 e) {
  vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y));
  float t = max(-n.z, 0.);
  n.xy += vec2(n.x >= 0. ? -t : t, n.y >= 0. ? -t : t);
  return normalize(n);
}

void main() {
  vec3 n = unfold(aNormal / 255.);
  vPoint = aPosition * uUnit;
  // The beat depends on the place alone, so that a thin vessel moves with the muscle below it. Each beat also twists a little.
  vec3 pull = (vPoint - uCore) * aExtra.y * uBeat;
  vView = uTurn * ((vPoint - pull - cross(vec3(.45, -.89, .1), pull) * .6) * uScale);
  vView.z -= uShift.z;
  vNormal = uTurn * n;
  vColor = aColor;
  vExtra = aExtra;
  gl_Position = onScreen(vView);
}`;

export const MESH_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vPoint;
in vec3 vView;
in vec3 vNormal;
in vec4 vColor;
in vec4 vExtra;
/** Light from behind: left and right. */
uniform vec3 uWarm;
uniform vec3 uCool;
/** How far the model is dissolved, from 0 to 1. */
uniform float uGone;
uniform float uFilm;
uniform float uGlass;
uniform vec4 uGrain;
/** The chosen place on the model and how strongly it glows. */
uniform vec4 uSpot;
uniform vec3 uSpotColor;
out vec4 result;
${NOISE}

const vec3 KEY = vec3(-.52, .62, .59);
const vec3 KEY_U = vec3(.75, 0., .66);
const vec3 KEY_V = vec3(.41, .78, -.47);

/** A rectangular lamp, as it shows in a shiny surface. */
float lamp(vec3 d, vec3 to, vec3 u, vec3 v, vec2 size, float soft) {
  float f = dot(d, to);
  if (f <= .02) return 0.;
  vec2 p = abs(vec2(dot(d, u), dot(d, v)) / f) - size;
  vec2 m = 1. - smoothstep(-soft, soft, p);
  return m.x * m.y;
}

/** The room around the model. It stays in place when the model turns. */
vec3 studio(vec3 d, float rough) {
  float soft = .05 + rough * 1.1;
  float weaker = 1. / (1. + rough * 5.);
  vec3 c = mix(vec3(.10, .07, .22), vec3(.55, .64, 1.15), smoothstep(-.8, .9, d.y));
  c += vec3(1.2, 1.17, 1.15) * 17. * weaker * lamp(d, KEY, KEY_U, KEY_V, vec2(.3, .46), soft);
  c += vec3(.8, .9, 1.25) * 9. * weaker * lamp(d, vec3(.93, .22, .3), vec3(-.3, 0., .95), vec3(-.2, .97, -.06), vec2(.1, .95), soft);
  c += uWarm * 3.2 * weaker * smoothstep(.45 - rough * .3, 1.02, dot(d, vec3(-.72, -.5, -.48)));
  c += uCool * 3.6 * weaker * smoothstep(.4 - rough * .3, 1.02, dot(d, vec3(.7, -.15, -.7)));
  return c;
}

vec3 bump(vec3 n, float height) {
  vec3 dx = dFdx(vView), dy = dFdy(vView);
  vec3 r1 = cross(dy, n), r2 = cross(n, dx);
  float det = dot(dx, r1);
  vec3 g = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
  return normalize(abs(det) * n - g);
}

/** Keeps colours pure when they get very bright (Khronos PBR Neutral). */
vec3 screen(vec3 c) {
  float low = min(c.r, min(c.g, c.b));
  c -= low < .08 ? low - 6.25 * low * low : .04;
  float peak = max(c.r, max(c.g, c.b));
  if (peak >= .76) {
    float to = 1. - .0576 / (peak - .52);
    c = mix(c * to / peak, vec3(to), 1. - 1. / (.15 * (peak - to) + 1.));
  }
  return pow(max(c, 0.), vec3(1. / 2.2));
}

void main() {
  float edge = 0.;
  if (uGone > 0.) {
    float left = noise(vPoint * 7.) * .62 + noise(vPoint * 19.) * .38 - uGone * 1.15 + .1;
    if (left < 0.) discard;
    edge = 1. - smoothstep(0., .1, left);
  }
  vec3 n = normalize(vNormal);
  vec3 v = normalize(-vView);
  if (!gl_FrontFacing) n = -n;
  if (uGrain.w > 0. && uGlass == 0.) n = bump(n, (noise(vPoint * uGrain.xyz) + .5 * noise(vPoint * uGrain.xyz * 2.3 + 7.)) * uGrain.w * (1. - vExtra.w));

  vec3 color = pow(vColor.rgb, vec3(2.2));
  float light = vColor.a, thin = vExtra.x, gloss = vExtra.z, metal = vExtra.w;
  float facing = clamp(dot(n, v), 0., 1.);
  float rim = pow(1. - facing, 3.);
  float rough = 1. - gloss;
  // Reflected light must not come out of a dark corner
  float open = clamp(light * 1.5 - .2 + facing * .1, 0., 1.);

  vec3 sky = mix(vec3(.20, .13, .42), vec3(.52, .57, .86), n.y * .5 + .5);
  float key = clamp((dot(n, KEY) + .3) / 1.3, 0., 1.);
  vec3 lit = sky * (light * light * .95 + .05) + vec3(1.2, 1.08, 1.) * key * key * (light * .85 + .15) * 1.45;
  // Glass is lit from all sides
  lit = mix(lit, vec3(1.02, .98, 1.08), uGlass * .75);
  // Light that falls through thin parts, coloured by what it passes
  vec3 through = color * (uWarm * clamp(.45 - n.x * .6, 0., 1.) + uCool * clamp(.45 + n.x * .6, 0., 1.)) * (thin * .55 + rim * .5);

  // A soft reflection of the surface itself and, on wet parts, the sharp one of the film of water above it
  vec3 base = mix(vec3(.04), color, metal);
  vec3 away = reflect(-v, n);
  float glance = pow(1. - facing, 5.);
  vec3 shine = studio(away, rough) * (base + (1. - base) * glance * (1. - rough * .7)) * open;
  shine += studio(away, .02) * (.035 + .9 * glance) * smoothstep(.6, .95, gloss) * (1. - metal) * open;
  vec3 film = .5 + .5 * cos(6.2832 * (vec3(0., .33, .67) + (1. - facing) * 1.15 + vPoint.y * .22 + .1));

  vec3 c = color * lit * (1. - metal * .85) + through * (1. - metal) + shine;
  c += film * pow(1. - facing, 1.6) * uFilm * (light * .8 + .2) * (1. - metal);
  c += mix(uWarm, uCool, n.x * .5 + .5) * rim * .55 * (light * .7 + .3);

  float near = uSpot.w > 0. ? distance(vPoint, uSpot.xyz) : 9.;
  c += uSpotColor * uSpot.w * (exp(-near * near * 26.) * .75);
  c += uSpotColor * edge * 2.4;

  if (uGlass > 0.) {
    float less = gl_FrontFacing ? .45 : .9;
    c -= shine * less;
    shine *= 1. - less;
    float cover = clamp(vExtra.x * .7 + pow(1. - facing, 2.2) * .7 + dot(shine, vec3(.22)), 0., 1.) * vColor.a * uGlass;
    result = vec4(screen(c) * cover, cover);
  } else {
    result = vec4(screen(c), 1.);
  }
}`;

export const DUST_VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aFrom;
layout(location = 1) in vec3 aTo;
layout(location = 2) in vec3 aColorFrom;
layout(location = 3) in vec3 aColorTo;
layout(location = 4) in vec4 aSeed;
uniform float uFlow;
uniform float uTime;
uniform float uPixel;
${CAMERA}
out vec4 vColor;

void main() {
  // Every grain starts a little later than the one before
  float t = clamp((uFlow * 1.5 - aSeed.x * .5), 0., 1.);
  float way = t * t * (3. - 2. * t);
  float free = sin(way * 3.1416);
  vec3 p = mix(aFrom, aTo, way);
  float a = aSeed.y * 6.2832 + uTime * (.4 + aSeed.z);
  vec3 drift = vec3(cos(a), sin(a * .8 + aSeed.w * 6.), sin(a)) * (.12 + aSeed.w * .5);
  p += drift * free;
  p.xz = mat2(cos(free * 1.3), sin(free * 1.3), -sin(free * 1.3), cos(free * 1.3)) * p.xz;
  vec3 view = uTurn * p;
  view.z -= uShift.z;
  gl_Position = onScreen(view);
  float shown = smoothstep(0., .1, uFlow) * (1. - smoothstep(.86, 1., uFlow));
  gl_PointSize = uPixel * (1.4 + aSeed.w * 3.2) * (.55 + free * .7) / -view.z;
  vColor = vec4(mix(aColorFrom, aColorTo, way) * (1. + free * .6), shown * (.35 + aSeed.z * .65));
}`;

export const DUST_FRAGMENT = `#version 300 es
precision mediump float;
in vec4 vColor;
uniform float uDark;
out vec4 result;
void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  float a = (exp(-d * d * 5.) - .006) * vColor.a;
  if (a <= 0.) discard;
  result = vec4(vColor.rgb * a, a * (1. - uDark * .85));
}`;
