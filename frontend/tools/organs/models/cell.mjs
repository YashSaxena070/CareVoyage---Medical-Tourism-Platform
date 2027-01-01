import { bake, glass, merge, paint, sheet, surface, tube } from "../mesh.mjs";
import { add, bumps, clamp, cross, formula, hex, layered, mix3, noise, pipe, random, Scene, smooth, sphere, unit } from "../sdf.mjs";

const PINK = hex("#ff5f97");
const LILAC = hex("#b48dff");
const BLUE = hex("#5f86ff");
const GOLD = hex("#ffb65e");

/** One cell: a clear membrane with receptors, the nucleus and what else is needed to live. */
export default function cell() {
  const next = random(12);
  const s = new Scene();
  const core = [0.06, 0.05, 0.02];
  s.add(bumps(sphere(core, 0.37), (x, y, z) => 0.014 * noise(x * 9, y * 9, z * 9), 0.014), {
    color: (x, y, z) => mix3(mix3(PINK, hex("#8a3df0"), clamp(0.5 + layered(x * 5, y * 5, z * 5) * 1.6)), hex("#ffd1e4"), smooth(0.24, 0.34, Math.abs(noise(x * 13, y * 13, z * 13))) * 0.5),
    gloss: 0.95,
  });
  // Folded sheets around the nucleus
  for (const [r, size] of [[0.46, 0.02], [0.555, -0.06]]) {
    s.add(formula((x, y, z) => {
      const far = Math.hypot(x - core[0], y - core[1], z - core[2]);
      // Open towards the visitor and to the upper left
      const patch = z * 0.5 - x * 0.42 + y * 0.42 + 0.05 * Math.sin(x * 9 + y * 7) - size;
      const e = 0.02, a = Math.abs(far - r - 0.018 * Math.sin(y * 13 + x * 9)) - 0.024 + e, b = patch + e;
      return (Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - e) * 0.85;
    }, core, r + 0.05), { k: 0.012, color: mix3(LILAC, BLUE, r * 7 - 3.1), gloss: 0.94 });
  }
  // Power stations
  for (const [x, y, z, a, b] of [[-0.42, 0.4, 0.22, 0.6, 0.3], [0.5, 0.36, 0.2, -0.7, 0.2], [0.42, -0.42, 0.26, 0.5, -0.2], [-0.2, -0.5, 0.3, 0.1, 0.4], [-0.56, -0.12, 0.28, 1.3, 0.1], [0.1, 0.58, -0.2, 0.2, 0.5], [0.55, 0.0, -0.3, 1.2, 0]]) {
    const way = unit([Math.cos(a), Math.sin(a), b]), at = [x, y, z];
    const line = [-1, -0.33, 0.33, 1].map((t) => [...add(at, way, t * 0.105), 0.062]);
    s.add(bumps(pipe(line, 8), (px, py, pz) => 0.009 * Math.sin(((px - x) * way[0] + (py - y) * way[1] + (pz - z) * way[2]) * 95), 0.01), { k: 0.012, color: mix3(GOLD, PINK, next() * 0.35), gloss: 0.95 });
  }
  // Small bubbles
  for (let i = 0; i < 26; i++) {
    const a = next() * 6.283, h = next() * 1.7 - 0.85, r = Math.sqrt(1 - h * h), far = 0.55 + next() * 0.14;
    s.add(sphere([Math.cos(a) * r * far, h * far, Math.sin(a) * r * far], 0.024 + next() * 0.03), { k: 0.012, color: [hex("#8fe3ff"), LILAC, hex("#ffc2dc")][i % 3], gloss: 0.97 });
  }
  const body = bake(paint(surface(s.d, [[-0.8, -0.8, -0.8], [0.8, 0.8, 0.8]], 0.034), s.look), s.d, { reach: 0.4 });

  // Receptors all over the membrane
  const pins = [];
  const count = 84;
  for (let i = 0; i < count; i++) {
    const h = 1 - (2 * (i + 0.5)) / count, a = i * 2.399963, r = Math.sqrt(1 - h * h);
    const out = unit([Math.cos(a) * r + (next() - 0.5) * 0.12, h, Math.sin(a) * r]);
    const side = unit(cross(out, unit([next() - 0.5, next() - 0.5, next() - 0.5])));
    const at = (far, off = 0) => add(add([0, 0, 0], out, far), side, off);
    const color = [PINK, BLUE, LILAC, hex("#ff9fc4")][i % 4];
    const paintIt = (line) => paint(tube(line, 6), color, { gloss: 0.95 });
    const fork = i % 3 !== 2;
    const list = [paintIt([[...at(0.74), 0.017], [...at(0.84), 0.015], [...at(fork ? 0.9 : 0.93), fork ? 0.016 : 0.015]])];
    if (fork) for (const sign of [-1, 1]) list.push(paintIt([[...at(0.895), 0.015], [...at(0.935, sign * 0.03), 0.016], [...at(0.985, sign * 0.056), 0.021]]));
    else list.push(paintIt([[...at(0.93), 0.032], [...at(0.96), 0.034]]));
    pins.push(...list);
  }
  for (const pin of pins) {
    pin.shade = pin.p.map((p) => clamp((Math.hypot(...p) - 0.7) / 0.14, 0.35, 1));
    pin.thin = pin.p.map(() => 0.5);
  }

  const hull = glass(sheet((u, v) => {
    const a = u * Math.PI * 2, b = 0.012 + v * (Math.PI - 0.024);
    return [Math.cos(a) * Math.sin(b) * 0.79, Math.cos(b) * 0.79, Math.sin(a) * Math.sin(b) * 0.79];
  }, 64, 40), (x, y) => mix3(hex("#c7a6ff"), hex("#ff9fcb"), clamp(0.5 - y * 0.6)), { density: 0.15 });
  const near = unit([-0.5, 0.42, 0.75]);
  return {
    solid: merge(body, ...pins),
    glass: hull,
    spots: { nucleus: { at: [0.16, 0.12, 0.36], normal: [0.2, 0.15, 0.97] }, receptor: { at: near.map((v) => v * 0.96), normal: near }, membrane: { at: unit([0.62, -0.4, 0.6]).map((v) => v * 0.8), normal: unit([0.62, -0.4, 0.6]) } },
  };
}
