import { bake, merge, opening, paint, surface } from "../mesh.mjs";
import { box, clamp, cone, ellipsoid, formula, gradient, hex, layered, mirror, mix3, onto, Scene, smooth, turn, vessel } from "../sdf.mjs";

const BONE = hex("#fff3e6");
const SHADE = hex("#c9b6ff");
const DISC = hex("#7fb2ff");
const HURT = hex("#ff4f86");
const NERVE = hex("#ffc14d");

/** Four lumbar vertebrae with their discs, the cord and its nerves. The back points to -z. */
export default function spine() {
  const s = new Scene();
  const step = 0.56;
  const bone = (x, y, z) => mix3(BONE, SHADE, clamp(0.12 + layered(x * 4, y * 4, z * 4) * 0.35));
  const bend = (y) => 0.1 * Math.cos(y * 1.25);
  const look = { k: 0.045, color: bone, gloss: 0.72 };

  // A drum with a waist, wider than deep
  const drum = (y, height, radius, waist) => formula((x, py, z) => {
    const h = py - y, r = Math.hypot(x / 1.24, z - bend(y)) - (radius - waist * (1 - (h / height) ** 2));
    const e = 0.045, a = r + e, b = Math.abs(h) - height + e;
    return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - e;
  }, [0, y, bend(y)], radius * 1.35 + height);

  const levels = [1.5, 0.5, -0.5, -1.5].map((v) => v * step);
  for (const y of levels) {
    const z = bend(y);
    s.add(drum(y, 0.185, 0.335, 0.045), { ...look, k: 0.01 });
    const parts = [
      cone([0.21, y + 0.07, z - 0.22], [0.24, y + 0.05, z - 0.46], 0.085, 0.08),
      cone([0.24, y + 0.03, z - 0.48], [0.03, y - 0.05, z - 0.72], 0.085, 0.075),
      cone([0.27, y + 0.05, z - 0.45], [0.7, y + 0.1, z - 0.55], 0.075, 0.05),
      ellipsoid([0.26, y + 0.2, z - 0.5], [0.075, 0.13, 0.085]),
      ellipsoid([0.2, y - 0.2, z - 0.58], [0.075, 0.13, 0.075]),
    ];
    for (const part of parts) s.add(part, look).add(mirror(part), look);
    s.add(turn(box([0, y - 0.12, z - 0.9], [0.05, 0.11, 0.2], 0.05), "x", -14), { ...look, k: 0.08 });
  }
  levels.slice(1).forEach((y, i) => {
    const at = y + step / 2, hurt = i === 1;
    s.add(drum(at, 0.092, 0.352, -0.02), { k: 0.008, gloss: 0.96, color: (x, py, z) => mix3(hurt ? HURT : DISC, [1, 1, 1], 0.12 + 0.3 * smooth(0.2, -0.4, Math.hypot(x, z))) });
    if (hurt) s.add(ellipsoid([0.17, at - 0.01, bend(at) - 0.33], [0.12, 0.075, 0.08]), { k: 0.06, gloss: 0.96, color: HURT });
  });

  // Cord and nerves
  const cord = vessel([[0, 1.32, bend(1.3) - 0.45, 0.095], [0, 0.6, bend(0.6) - 0.45, 0.095], [0, 0, bend(0) - 0.45, 0.095], [0, -0.6, bend(-0.6) - 0.45, 0.095], [0, -1.3, bend(-1.3) - 0.45, 0.09]], { ends: ["first", "last"], count: 30 });
  s.add(cord, { k: 0.01, color: NERVE, gloss: 0.9 });
  const ends = [...cord.open];
  for (const y of levels) for (const side of [-1, 1]) {
    const z = bend(y) - 0.45, o = y - step / 2 + 0.1;
    if (o < -1.2) continue;
    const nerve = vessel([[side * 0.05, o + 0.14, z, 0.05], [side * 0.24, o + 0.02, z + 0.05, 0.058], [side * 0.5, o - 0.12, z + 0.2, 0.046], [side * 0.66, o - 0.36, z + 0.32, 0.042]], { count: 14 });
    s.add(nerve, { k: 0.03, color: NERVE, gloss: 0.9 });
    ends.push(...nerve.open);
  }

  const mesh = bake(paint(surface(s.d, [[-0.82, -1.5, -1.25], [0.82, 1.5, 0.62]], 0.036), s.look), s.d, { reach: 0.45 });
  const spot = (p) => {
    const at = onto(s.d, p, 0.01);
    return { at, normal: gradient(s.d, ...at, 0.02) };
  };
  return {
    solid: merge(mesh, ...ends.map((end) => opening(end, NERVE, { inside: hex("#fff1c9"), sides: 16, wall: 0.4 }))),
    spots: { disc: spot([0.36, 0, bend(0) + 0.24]), vertebra: spot([0.3, levels[1], bend(levels[1]) + 0.3]), nerve: spot([0.52, levels[1] - step / 2 - 0.02, bend(0.2) - 0.24]) },
  };
}
