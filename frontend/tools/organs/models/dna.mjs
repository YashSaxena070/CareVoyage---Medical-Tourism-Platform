import { merge, paint, tube } from "../mesh.mjs";
import { clamp, hex, mix, mix3 } from "../sdf.mjs";

/** The double helix, for pages that are about more than one specialty. */
export default function dna() {
  const H = 1.2, R = 0.36, turns = 1.9;
  const at = (t, phase, r = R) => {
    const a = t * turns * Math.PI * 2 + phase;
    return [Math.cos(a) * r, mix(-H, H, t), Math.sin(a) * r];
  };
  const parts = [];
  const strands = [[0, hex("#ff5f97"), hex("#b48dff")], [2.3, hex("#5f86ff"), hex("#8fe0ff")]];
  for (const [phase, low, high] of strands) {
    const line = Array.from({ length: 121 }, (_, i) => [...at(i / 120, phase), 0.052 + 0.012 * Math.cos((i / 120) * 44 * Math.PI * 2 * 0.5)]);
    parts.push(paint(tube(line, 12), (x, y) => mix3(low, high, clamp((y + H) / (2 * H))), { gloss: 0.96 }));
  }
  const pairs = [["#ffb65e", "#ff7ba3"], ["#8fe0ff", "#b48dff"], ["#ff7ba3", "#ffb65e"], ["#b48dff", "#8fe0ff"]].map((pair) => pair.map(hex));
  for (let i = 0; i < 26; i++) {
    const t = (i + 0.5) / 26, a = at(t, 0), b = at(t, 2.3), middle = a.map((v, k) => (v + b[k]) / 2);
    const [one, two] = pairs[(i * 7) % 4];
    const bar = (from, to) => [0, 0.5, 1].map((v) => [...from.map((p, k) => mix(p, to[k], v)), 0.024]);
    parts.push(paint(tube(bar(a, mix3(middle, a, 0.03)), 8), one, { gloss: 0.96 }), paint(tube(bar(b, mix3(middle, b, 0.03)), 8), two, { gloss: 0.96 }));
  }
  const mesh = merge(...parts);
  mesh.shade = mesh.p.map((p) => clamp(0.55 + Math.hypot(p[0], p[2]) * 1.2));
  mesh.thin = mesh.p.map(() => 0.35);
  return { solid: mesh, spots: {} };
}
