import { bake, glass, merge, paint, sheet, surface, tube } from "../mesh.mjs";
import { add, bumps, clamp, cross, curve, dot, hex, layered, mix, mix3, random, Scene, smooth, sphere, sub, unit } from "../sdf.mjs";

/** An embryo on the third day: eight cells in their clear shell, with a few sperm cells still outside. */
export default function embryo() {
  const s = new Scene();
  const cells = [];
  for (let i = 0; i < 8; i++) {
    const top = i < 4, a = (i % 4) * (Math.PI / 2) + (top ? 0.35 : 1.13);
    cells.push([Math.cos(a) * 0.355, (top ? 0.27 : -0.27) + 0.03 * Math.sin(i * 2.3), Math.sin(a) * 0.355]);
  }
  const tints = ["#ff9ec4", "#ffb8a8", "#c9a2ff", "#ff8fb4", "#a9a6ff", "#ff9ec4", "#ffb1c9", "#d29bff"].map(hex);
  cells.forEach((c, i) => {
    s.add(bumps(sphere(c, 0.352), (x, y, z) => 0.008 * layered(x * 5, y * 5, z * 5), 0.01), {
      k: 0.026,
      color: (x, y, z) => {
        // The nucleus shines through the middle of each cell
        const out = unit(sub([x, y, z], c)), to = unit(add(c, [0, 0, 0.9]));
        const glow = smooth(0.8, 0.95, dot(out, unit(add(to, unit(c), 0.4))));
        return mix3(mix3(tints[i], [1, 1, 1], clamp(0.18 + layered(x * 4, y * 4, z * 4) * 0.5)), hex("#ff4f8f"), glow * 0.75);
      },
      gloss: 0.96,
    });
  });
  s.add(sphere([0.12, 0.72, 0.18], 0.085), { k: 0.015, color: hex("#ffe1ec"), gloss: 0.96 });
  s.add(sphere([0.27, 0.68, 0.1], 0.06), { k: 0.015, color: hex("#e6d6ff"), gloss: 0.96 });
  const body = bake(paint(surface(s.d, [[-0.74, -0.7, -0.74], [0.74, 0.84, 0.74]], 0.036), s.look), s.d, { reach: 0.5 });
  body.thin = body.thin.map((v) => clamp(v + 0.25));

  // Sperm cells: a flat head and a long tail
  const next = random(5);
  const swimmers = [[-0.75, 0.62, 0.55], [0.9, 0.35, 0.55], [-0.95, -0.35, 0.4], [0.62, -0.72, 0.62], [0.35, 1.02, -0.35], [-0.3, -0.98, 0.45]].flatMap((v) => {
    const out = unit(v), side = unit(cross(out, [0.2, 1, 0.3]));
    const head = add([0, 0, 0], out, 1.035);
    const up = cross(side, out);
    const oval = sheet((u, t) => {
      const a = u * Math.PI * 2, b = mix(0.02, Math.PI - 0.02, t);
      return add(add(add(head, side, Math.cos(a) * Math.sin(b) * 0.045), up, Math.sin(a) * Math.sin(b) * 0.026), out, -Math.cos(b) * 0.068);
    }, 12, 8, { flip: true });
    const turn = next() * 6;
    const tail = curve([0, 1, 2, 3, 4, 5].map((i) => [...add(add(head, out, 0.06 + i * 0.1), side, Math.sin(i * 1.5 + turn) * 0.05 * Math.min(1, i)), mix(0.013, 0.004, i / 5)]), 22);
    return [paint(oval, hex("#cfe0ff"), { gloss: 0.96 }), paint(tube(tail, 5), hex("#a9c4ff"), { gloss: 0.9 })];
  });
  for (const m of swimmers) {
    m.shade = m.p.map(() => 1);
    m.thin = m.p.map(() => 0.7);
  }

  const shell = (radius, density, color) => glass(sheet((u, v) => {
    const a = u * Math.PI * 2, b = mix(0.012, Math.PI - 0.012, v);
    return [Math.cos(a) * Math.sin(b) * radius, Math.cos(b) * radius, Math.sin(a) * Math.sin(b) * radius];
  }, 56, 34), color, { density });
  return {
    solid: merge(body, ...swimmers),
    glass: merge(shell(0.86, 0.03, hex("#c4b4ff")), shell(0.97, 0.05, hex("#b9c6ff"))),
    spots: { embryo: { at: [0.2, 0.2, 0.66], normal: [0.15, 0.12, 0.98] }, shell: { at: unit([0.75, 0.5, 0.5]).map((v) => v * 0.97), normal: unit([0.75, 0.5, 0.5]) }, sperm: { at: unit([-0.75, 0.62, 0.55]).map((v) => v * 1.07), normal: unit([-0.75, 0.62, 0.55]) } },
  };
}
