/**
 * Paints the clearing at night behind the 3D view: `npm run organs:scene`.
 * It is computed from noise like the models, so the website needs no stock photo. Needs Edge or Chrome (`E2E_BROWSER`).
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

const here = dirname(fileURLToPath(import.meta.url));
const target = process.env.SCENE_OUT ?? join(here, "../../public/organs");
const styles = join(here, "../../app/styles/stage.css");
const [WIDTH, HEIGHT] = [1920, 1080];

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uSize;
out vec4 color;

float hash(vec2 p) { p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float cloud(vec2 p) {
  float sum = 0., size = .5;
  for (int i = 0; i < 5; i++) { sum += size * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; size *= .5; }
  return sum;
}
vec3 rgb(int hex) { return pow(vec3(hex >> 16 & 255, hex >> 8 & 255, hex & 255) / 255., vec3(2.2)); }

// Trunks of one row. The nearer the row, the darker and the softer it is
float trunks(vec2 p, float cells, float seed, float blur) {
  float sum = 0., x = p.x * cells;
  for (float k = -1.; k <= 1.; k++) {
    float i = floor(x) + k, r = hash(vec2(i, seed));
    if (r < .22) continue;
    float lean = (hash(vec2(i, seed + 3.)) - .5) * .3;
    float middle = i + .5 + (r - .5) * .7 + lean * (p.y - .3) * cells * .2 + (noise(vec2(i * 7., p.y * 3.)) - .5) * .16;
    float wide = mix(.035, .13, hash(vec2(i, seed + 9.))) * (1.25 - p.y * .5) + smoothstep(.16, 0., p.y - .26) * .05;
    sum = max(sum, smoothstep(wide + blur, wide - blur * .6, abs(x - middle)));
    // A few branches
    for (float b = 0.; b < 4.; b++) {
      float from = .52 + b * .12 + hash(vec2(i, seed + b)) * .1, side = hash(vec2(i + b, seed + 5.)) > .5 ? 1. : -1.;
      float along = (x - middle) * side;
      float rise = from + along * (.12 + .1 * hash(vec2(b, i))) / cells * 5.;
      float thin = .011 * (1. - along / 1.1);
      sum = max(sum, step(0., along) * step(along, 1.1) * smoothstep(thin + blur * .22, thin * .4, abs(p.y - rise)) * .85);
    }
  }
  return sum;
}

// Discs of light, out of focus
vec3 lights(vec2 p, float cells, float seed, float share, float small, float big, float soft) {
  vec3 sum = vec3(0);
  vec2 q = p * cells;
  for (int k = 0; k < 9; k++) {
    vec2 i = floor(q) + vec2(k % 3 - 1, k / 3 - 1);
    float r = hash(i + seed);
    if (r > share) continue;
    vec2 at = i + .5 + (vec2(hash(i + seed + 1.7), hash(i + seed + 4.1)) - .5) * .9;
    float radius = mix(small, big, hash(i + seed + 8.3));
    float disc = smoothstep(radius, radius * soft, length(q - at));
    float tone = hash(i + seed + 6.2);
    vec3 c = tone < .45 ? rgb(0x7a6bff) : tone < .72 ? rgb(0x4f8dff) : tone < .9 ? rgb(0xc77dff) : rgb(0xff9ad9);
    sum += c * disc * mix(.35, 1., hash(i + seed + 2.9));
  }
  return sum;
}

// Flower heads that stand in rows, small at the edge of the clearing and large in front
vec4 meadow(vec2 p, float ground) {
  vec4 sum = vec4(0);
  for (float k = 0.; k < 22.; k++) {
    float t = (k + .5) / 22., size = mix(.0035, .034, pow(t, 1.7));
    float x = p.x / (size * 3.1) + hash(vec2(k, 3.)) * 40.;
    for (float side = -1.; side <= 1.; side++) {
      float i = floor(x) + side;
      vec2 seed = vec2(i, k * 7.);
      if (hash(seed) > .74) continue;
      vec2 at = vec2((i + .5 + (hash(seed + 1.) - .5) * .9 - hash(vec2(k, 3.)) * 40.) * size * 3.1, ground - pow(t, 1.5) * ground * 1.02 + (hash(seed + 2.) - .5) * size * 5.);
      vec2 d = (p - at) / size;
      float a = atan(d.y * 1.25, d.x), far = length(d * vec2(1., 1.25));
      float petals = .62 + .3 * abs(cos(a * 2.5 + hash(seed + 3.) * 6.));
      float soft = mix(.9, .35, smoothstep(0., .5, t)) + smoothstep(.72, 1., t) * .9;
      float disc = smoothstep(petals + soft * .5, petals - soft * .5, far);
      float tone = hash(seed + 5.);
      vec3 c = tone < .5 ? rgb(0x8272ff) : tone < .74 ? rgb(0x5c86ff) : tone < .92 ? rgb(0xb585ff) : rgb(0xff9fdc);
      c = mix(c, vec3(1., .95, 1.), smoothstep(.3, 0., far) * .5);
      sum = vec4(mix(sum.rgb, c * mix(.5, 1.05, hash(seed + 7.)), disc * .85), max(sum.a, disc * .85));
      // Its stem
      float stem = smoothstep(.16, .02, abs(d.x + sin(d.y * .8) * .12)) * step(d.y, -.4) * smoothstep(-6., -1., d.y);
      sum = vec4(mix(sum.rgb, rgb(0x2a3fae) * .6, stem * .35 * (1. - disc)), max(sum.a, stem * .35));
    }
  }
  return sum;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  float wide = uSize.x / uSize.y;
  vec2 p = vec2((uv.x - .5) * wide, uv.y);
  float horizon = .33;

  // Air: a bright mist in the middle, night at the edges
  float glow = exp(-length((p - vec2(-.05, .47)) * vec2(1.05, 1.75)) * 2.1);
  vec3 c = mix(rgb(0x070820), rgb(0x232c86), smoothstep(1.15, .3, uv.y));
  c += rgb(0x6f7dff) * glow * 1.05 + rgb(0xb7a4ff) * pow(glow, 2.6) * 1.2;
  c += rgb(0xd55bd6) * exp(-length((p - vec2(.72, .36)) * vec2(1.5, 2.6)) * 3.) * .5;
  c += rgb(0x2f7bff) * exp(-length((p - vec2(-.78, .5)) * vec2(1.6, 1.8)) * 3.) * .4;

  // Four rows of trees with mist between them
  vec3 mist = mix(rgb(0x4a56d8), rgb(0x8c7cff), glow);
  for (float row = 0.; row < 4.; row++) {
    float near = row / 3.;
    float t = trunks(p * vec2(1., 1.) + vec2(row * 3.7, 0.), mix(9., 2.6, near), 11. + row * 5., mix(.05, .1, near));
    // The clearing stays open in the middle
    t *= smoothstep(mix(.02, .5, near), mix(.2, 1., near), abs(p.x + .04));
    vec3 bark = mix(mist * .42, rgb(0x05061a), pow(near, .55));
    c = mix(c, bark, t * mix(.55, .93, near));
    float fog = cloud(vec2(p.x * 1.6 + row * 9., p.y * 4.5 - row)) * exp(-abs(uv.y - horizon - .06) * mix(5., 9., near));
    c += mist * fog * mix(.42, .16, near);
  }
  // Leaves close the picture at the top
  float leaves = smoothstep(.42, .72, cloud(p * 5.5 + 3.) + smoothstep(.55, 1.05, uv.y) * .36 + smoothstep(.45, 1., abs(p.x)) * .2 - .2);
  c = mix(c, rgb(0x060719) + rgb(0x2b36a8) * .12, leaves * smoothstep(.5, .95, uv.y) * .86);

  // Rays through the branches
  vec2 sun = p - vec2(-.02, 1.35);
  float angle = atan(sun.x, -sun.y);
  float rays = smoothstep(.42, .8, noise(vec2(angle * 17., 2.)) * .6 + noise(vec2(angle * 43., 7.)) * .4);
  c += rgb(0x93a2ff) * rays * exp(-abs(angle) * 3.4) * smoothstep(.12, .62, uv.y) * smoothstep(1.05, .7, uv.y) * .34;

  // The meadow
  float ground = horizon + (cloud(vec2(p.x * 2.2, 1.)) - .5) * .09 + abs(p.x) * .035;
  float below = smoothstep(ground + .012, ground - .03, uv.y);
  float depth = clamp((ground - uv.y) / ground, 0., 1.);
  vec3 grass = mix(rgb(0x3b3fae), rgb(0x080a22), pow(depth, .5));
  grass *= .75 + .6 * cloud(vec2(p.x * 14., pow(depth, .5) * 26.));
  grass += rgb(0x8f86ff) * glow * .8 * (1. - depth);
  c = mix(c, grass, below);
  vec4 flowers = meadow(p, ground);
  c = mix(c, flowers.rgb * (.55 + glow * 1.1), flowers.a);
  // Large lights close to the lens
  c += lights(p + vec2(3.), 6.5, 71., .3, .16, .4, .82) * smoothstep(.36, 0., uv.y) * .34;
  c += lights(p + vec2(7.), 11., 91., .14, .05, .15, .6) * smoothstep(.15, .5, uv.y) * smoothstep(.95, .6, uv.y) * .7;

  c *= mix(.36, 1., smoothstep(1.3, .3, length((uv - vec2(.5, .47)) * vec2(1.7, 1.5))));
  c = 1. - exp(-c * .82);
  color = vec4(pow(c, vec3(1. / 2.2)), 1);
}`;

const browser = await chromium.launch({ channel: process.env.E2E_BROWSER ?? "msedge" });
const page = await browser.newPage();
const pictures = await page.evaluate(async ([source, width, height]) => {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true });
  const program = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}"], [gl.FRAGMENT_SHADER, source]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.uniform2f(gl.getUniformLocation(program, "uSize"), width, height);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  // Slightly out of focus, so that text stays readable and the file small
  const small = Object.assign(document.createElement("canvas"), { width, height });
  const pen = small.getContext("2d");
  pen.filter = "blur(2px)";
  pen.drawImage(canvas, -12, -7, width + 24, height + 14);
  const text = async (from, size, quality) => {
    const out = Object.assign(document.createElement("canvas"), { width: size, height: Math.round((size * height) / width) });
    out.getContext("2d").drawImage(from, 0, 0, out.width, out.height);
    const blob = await new Promise((done) => out.toBlob(done, "image/webp", quality));
    return btoa(Array.from(new Uint8Array(await blob.arrayBuffer()), (byte) => String.fromCharCode(byte)).join(""));
  };
  return { clearing: await text(small, width, 0.72), "clearing-small": await text(small, 900, 0.7) };
}, [FRAGMENT, WIDTH, HEIGHT]);
await browser.close();

let css = process.env.SCENE_OUT ? null : readFileSync(styles, "utf8");
for (const [name, text] of Object.entries(pictures)) {
  const bytes = Buffer.from(text, "base64");
  const file = `${name}.${createHash("sha256").update(bytes).digest("hex").slice(0, 8)}.webp`;
  const own = new RegExp(`\\b${name}\\.[0-9a-f]{8}\\.webp`, "g");
  for (const old of readdirSync(target)) if (new RegExp(`^${name}\\.[0-9a-f]{8}\\.webp$`).test(old)) rmSync(join(target, old));
  writeFileSync(join(target, file), bytes);
  css = css?.replace(own, file) ?? null;
  console.log(`${file}: ${Math.round(bytes.length / 1024)} kB`);
}
if (css) writeFileSync(styles, css);
