import { bake, coat, glass, grow, merge, opening, paint, sheet, surface, tube } from "../mesh.mjs";
import { band, box, clamp, ellipsoid, formula, gradient, hex, layered, mix, mix3, noise, onto, Scene, smooth, sphere, vessel } from "../sdf.mjs";

const WHITE = hex("#f7f4ff");
const RETINA = hex("#ff7d6b");
const CHOROID = hex("#8c1f5a");
const MUSCLE = hex("#e8436f");

/** The eye looks to +z. A window in the upper right side shows the lens and the retina. */
export default function eye() {
  const R = 0.86, wall = 0.1;
  const s = new Scene();
  const layers = (x, y, z) => {
    const r = Math.hypot(x, y, z);
    if (r > R - 0.035) return mix3(WHITE, hex("#ffc4d6"), clamp(smooth(0.1, -0.8, z) * 0.55 + layered(x * 4, y * 4, z * 4) * 0.12));
    return mix3(RETINA, CHOROID, smooth(R - wall + 0.02, R - wall + 0.055, r) * 0.9);
  };
  const ball = formula((x, y, z) => Math.abs(Math.hypot(x, y, z) - (R - wall / 2)) - wall / 2, [0, 0, 0], R);
  s.add(ball, { color: layers, gloss: 0.93 });

  // Muscles
  const strap = (up, right) => band([0.18, -0.18, -0.55, -0.95, -1.3].map((z, i) => {
    const far = [0.868, 0.885, 0.72, 0.42, 0.24][i];
    return [right * far, up * far, z, [0.022, 0.05, 0.07, 0.07, 0.05][i]];
  }), up ? [1, 0, 0] : [0, 1, 0], 0.24, { lanes: 4, k: 0.06 });
  const fibre = (x, y, z) => mix3(MUSCLE, hex("#ffd0d6"), clamp(smooth(-0.1, 0.2, z) * 0.9 + 0.2 * noise(x * 26, y * 26, z * 2)));
  for (const [up, right] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) s.add(strap(up, right), { k: 0.03, color: fibre, gloss: 0.86 });

  // The window, then everything inside it
  s.cut(box([0.72, 0.72, -0.02], [0.64, 0.64, 0.46], 0.1), { k: 0.02 });
  s.cut(formula((x, y, z) => Math.max(Math.hypot(x, y) - 0.45, 0.4 - z), [0, 0, 0.8], 0.7), { k: 0.02 });
  const ring = formula((x, y, z) => Math.hypot(Math.hypot(x, y) - 0.52, (z - 0.52) * 0.8) - 0.07 - 0.012 * Math.cos(Math.atan2(y, x) * 40), [0, 0, 0.52], 0.68);
  s.add(ring, { k: 0.03, color: hex("#c43c78"), gloss: 0.85 });
  const nerve = vessel([[0, -0.05, -0.78, 0.15], [0.0, -0.06, -1.05, 0.13], [0.04, -0.08, -1.32, 0.125], [0.12, -0.1, -1.6, 0.125]], { count: 14 });
  s.add(nerve, { k: 0.07, color: hex("#ffd8b5"), gloss: 0.88 });
  const lens = ellipsoid([0, 0, 0.33], [0.38, 0.38, 0.17]);
  const body = bake(paint(surface(s.d, [[-1.02, -1.02, -1.62], [1.02, 1.02, 0.8]], 0.036), s.look), s.d, { reach: 0.5 });

  // Iris: a finer surface, so that its fibres are sharp
  const iris = sheet((u, v) => {
    const a = u * Math.PI * 2, r = mix(0.165, 0.47, v);
    return [Math.cos(a) * r, Math.sin(a) * r, 0.6 - 0.05 * Math.sin(v * Math.PI) - 0.03 * v + 0.012 * noise(Math.cos(a) * 16, Math.sin(a) * 16, v * 3)];
  }, 160, 12, { flip: true });
  paint(iris, (x, y) => {
    const r = Math.hypot(x, y), a = Math.atan2(y, x), t = (r - 0.165) / 0.305;
    const ray = noise(Math.cos(a) * 15, Math.sin(a) * 15, r * 5) * 0.5 + noise(Math.cos(a) * 34, Math.sin(a) * 34, r * 9) * 0.35;
    let c = mix3(hex("#7fe0ff"), hex("#3a4bff"), smooth(0.1, 0.95, t));
    c = mix3(c, hex("#ffb86b"), smooth(0.36, 0.02, t) * 0.75);
    return mix3(mix3(c, [1, 1, 1], clamp(ray) * 0.55), hex("#160a45"), clamp(-ray * 0.9 + smooth(0.8, 1, t) * 0.8 + smooth(0.09, 0, t) * 0.7));
  }, { gloss: 0.7 });
  iris.shade = iris.p.map(() => 0.95);
  iris.thin = iris.p.map(() => 0.1);
  const pupil = sheet((u, v) => [Math.cos(u * 6.2832) * 0.2 * v, Math.sin(u * 6.2832) * 0.2 * v, 0.575], 40, 2, { flip: true });
  paint(pupil, hex("#05020f"), { gloss: 0.4 });
  pupil.shade = pupil.p.map(() => 0.1);
  pupil.thin = pupil.p.map(() => 0);

  // The lens and the threads that hold it
  const drop = surface(lens.d, [[-0.44, -0.44, 0.1], [0.44, 0.44, 0.56]], 0.045);
  coat(drop, s.d, (x, y) => mix3(hex("#ffe6b0"), hex("#ffb45e"), smooth(0, 0.4, Math.hypot(x, y))), { gloss: 1 }, { strength: 0.35 });
  drop.thin = drop.p.map(() => 0.45);
  const threads = Array.from({ length: 36 }, (_, i) => {
    const a = (i / 36) * Math.PI * 2, c = Math.cos(a), e = Math.sin(a);
    return coat(tube([[c * 0.36, e * 0.36, 0.35, 0.006], [c * 0.42, e * 0.42, 0.42, 0.005], [c * 0.48, e * 0.48, 0.5, 0.006]], 4), s.d, hex("#ffe9f2"), {}, { strength: 0.4 });
  });

  // Vessels: outside on the white, inside on the retina
  const outside = (x, y, z) => Math.hypot(x, y, z) > R - 0.03 && z < 0.55;
  const veins = [0.6, 1.7, 2.7, 3.5, 4.4, 5.4].flatMap((a, i) =>
    grow(s.d, [Math.cos(a) * 0.55, Math.sin(a) * 0.55, -0.62], [Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.9], { length: 1.25, radius: 0.012, end: 0.004, wander: 0.4, branches: 4, spread: 0.6, seed: 40 + i, step: 0.045, inside: outside }),
  ).map((line) => coat(tube(line, 5), s.d, hex("#ff3f6b"), { gloss: 0.9 }, { strength: 0.6 }));
  const within = (x, y, z) => Math.hypot(x, y, z) < R - wall / 2 && z < 0.3;
  const roots = [3.4, 4.0, 4.7, 5.4, 2.6, 0.2].flatMap((a, i) =>
    grow(s.d, [Math.cos(a) * 0.12, Math.sin(a) * 0.12, -0.74], [Math.cos(a), Math.sin(a), 0.2], { length: 1.1, radius: 0.014, end: 0.004, wander: 0.35, branches: 4, spread: 0.6, seed: 70 + i, step: 0.045, inside: within }),
  ).map((line) => coat(tube(line, 5), s.d, hex("#a30f3f"), { gloss: 0.9 }, { strength: 0.6 }));

  // The cornea: a clear dome
  const dome = glass(sheet((u, v) => {
    const a = u * Math.PI * 2, t = v * 0.94;
    return [Math.cos(a) * Math.sin(t) * 0.585, Math.sin(a) * Math.sin(t) * 0.585, 0.375 + Math.cos(t) * 0.585];
  }, 48, 14), hex("#c9dcff"), { density: 0.02, strength: 1 });

  const at = [0.24, 0.2, 0.86];
  const lensAt = onto(lens.d, [0.24, 0.24, 0.3]);
  return {
    solid: merge(body, ...nerve.open.map((end) => opening(end, hex("#ffd8b5"), { d: s.d, wall: 0.3, inside: hex("#ff9d8a") })), iris, pupil, drop, ...threads, ...veins, ...roots),
    glass: dome,
    spots: { cornea: { at, normal: gradient(sphere([0, 0, 0.375], 0.585).d, ...at) }, lens: { at: lensAt, normal: [0.72, 0.5, 0.48] }, retina: { at: [-0.32, -0.1, -0.68], normal: [0.66, 0.44, 0.6] } },
  };
}
