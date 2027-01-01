import { bake, grow, merge, opening, paint, surface, tube } from "../mesh.mjs";
import { add, bumps, clamp, cross, curve, ellipsoid, gradient, hex, layered, mix, mix3, noise, onto, pipe, Scene, smooth, sphere, sub, turn, unit, vessel } from "../sdf.mjs";

const ROSE = hex("#ee6f92");
const DEEP = hex("#c23a72");
const LILAC = hex("#8f7dff");
const PEARL = hex("#ffd9dc");
const CREAM = hex("#fff0ea");
const RED = hex("#f2294f");
const BLUE = hex("#4a63ff");
const NAVY = hex("#3344d8");

/** The front view: x is the right-hand side of the picture, so the left half of the heart. */
export default function heart() {
  const left = turn(ellipsoid([0.27, -0.3, -0.06], [0.56, 0.86, 0.56]), "z", 31);
  const right = turn(ellipsoid([-0.13, -0.27, 0.2], [0.56, 0.7, 0.45]), "z", 40);
  const crinkled = (s, strength) => bumps(s, (x, y, z) => noise(x * 11, y * 11, z * 11) * strength + noise(x * 5, y * 5, z * 5) * strength, strength * 2);

  const muscle = (x, y, z) => {
    const down = smooth(0.25, -1.05, y + x * -0.15);
    const veil = layered(x * 2.2, y * 2.2, z * 2.2) * 0.5 + 0.5;
    return mix3(mix3(ROSE, DEEP, veil * 0.55), LILAC, clamp(down * 0.9 + (veil - 0.5) * 0.5));
  };
  const beat = (x, y) => clamp(0.35 + smooth(0.35, -0.6, y) * 0.65);
  const s = new Scene();
  // Chambers
  s.add(ellipsoid([0.08, 0.36, -0.42], [0.5, 0.33, 0.33]), { color: PEARL, weight: 0.25 });
  s.add(left, { k: 0.16, color: muscle, weight: beat });
  s.add(sphere([0.63, -0.96, 0.1], 0.17), { k: 0.34, color: muscle, weight: beat });
  s.add(right, { k: 0.075, color: muscle, weight: beat });
  s.add(turn(ellipsoid([-0.6, 0.2, 0.02], [0.34, 0.47, 0.39]), "z", 8), { k: 0.055, color: (x, y, z) => mix3(PEARL, ROSE, clamp(0.35 + layered(x * 3, y * 3, z * 3))), weight: 0.3 });
  // The way out of the right ventricle
  s.add(pipe([[-0.18, -0.05, 0.36, 0.3], [-0.05, 0.28, 0.36, 0.23], [0.06, 0.5, 0.28, 0.2]], 10), { k: 0.14, color: (x, y, z) => mix3(muscle(x, y, z), BLUE, smooth(0.2, 0.5, y)), weight: 0.3 });

  // Great vessels, each with its colour. All but the pulmonary trunk end open.
  const aorta = [[-0.12, 0.28, 0.06, 0.2], [-0.25, 0.62, 0.14, 0.215], [-0.2, 0.96, 0.06, 0.215], [0.06, 1.13, -0.1, 0.205], [0.34, 1.0, -0.32, 0.19], [0.44, 0.66, -0.5, 0.18], [0.45, 0.1, -0.66, 0.165], [0.44, -0.34, -0.72, 0.155]];
  const trunk = [[0.06, 0.45, 0.29, 0.2], [0.17, 0.68, 0.14, 0.2], [0.24, 0.8, -0.06, 0.185]];
  const vessels = [
    [aorta, RED],
    [trunk, BLUE],
    [[[0.22, 0.79, -0.02, 0.17], [0.55, 0.86, -0.12, 0.15], [0.82, 0.86, -0.2, 0.13], [1.02, 0.9, -0.24, 0.125]], BLUE],
    [[[0.2, 0.77, -0.1, 0.16], [-0.2, 0.74, -0.24, 0.15], [-0.7, 0.72, -0.24, 0.135], [-1.04, 0.77, -0.22, 0.13]], BLUE],
    [[[-0.22, 1.02, 0.03, 0.115], [-0.29, 1.27, 0.05, 0.1], [-0.37, 1.52, 0.07, 0.1]], RED],
    [[[0.03, 1.2, -0.09, 0.085], [0.0, 1.4, -0.09, 0.075], [-0.01, 1.58, -0.1, 0.075]], RED],
    [[[0.22, 1.14, -0.2, 0.085], [0.3, 1.34, -0.22, 0.078], [0.37, 1.51, -0.24, 0.078]], RED],
    [[[-0.6, 0.4, 0.0, 0.15], [-0.56, 0.75, -0.02, 0.135], [-0.57, 1.02, -0.03, 0.13], [-0.62, 1.3, -0.02, 0.135]], NAVY],
    [[[-0.58, 0.0, -0.16, 0.17], [-0.56, -0.4, -0.24, 0.15], [-0.57, -0.82, -0.27, 0.15]], NAVY],
    [[[-0.3, 0.44, -0.42, 0.1], [-0.74, 0.44, -0.4, 0.085], [-1.04, 0.48, -0.36, 0.085]], RED],
    [[[-0.3, 0.26, -0.46, 0.1], [-0.74, 0.21, -0.42, 0.085], [-1.02, 0.16, -0.38, 0.085]], RED],
    [[[0.4, 0.44, -0.44, 0.1], [0.78, 0.54, -0.42, 0.085], [1.04, 0.6, -0.38, 0.085]], RED],
    [[[0.4, 0.26, -0.48, 0.1], [0.78, 0.27, -0.46, 0.085], [1.04, 0.27, -0.42, 0.085]], RED],
  ];
  const tubes = vessels.map(([points], i) => vessel(points, { ends: i === 1 ? [] : ["last"] }));
  vessels.forEach(([, color], i) => s.add(tubes[i], { k: i < 2 ? 0.05 : 0.045, color: mix3(color, CREAM, 0.08), gloss: 0.9 }));

  // The two ears of the atria, with their crinkled edges
  s.add(turn(crinkled(ellipsoid([-0.37, 0.4, 0.3], [0.27, 0.15, 0.15]), 0.02), "z", -24), { k: 0.05, color: (x, y, z) => mix3(PEARL, ROSE, clamp(0.3 + layered(x * 5, y * 5, z * 5))), weight: 0.3 });
  s.add(turn(crinkled(ellipsoid([0.5, 0.34, 0.1], [0.2, 0.13, 0.22]), 0.02), "z", -32), { k: 0.05, color: (x, y, z) => mix3(PEARL, ROSE, clamp(0.3 + layered(x * 5, y * 5, z * 5))), weight: 0.3 });

  // The front of the surface at a place in the picture, and the furrow between two chambers
  const front = (x, y) => {
    let z = 1.4;
    for (let i = 0; i < 90; i++) {
      const d = s.d(x, y, z);
      if (d < 0.002) return [x, y, z];
      z -= Math.max(0.004, d * 0.7);
      if (z < -1) return null;
    }
    return [x, y, z];
  };
  const furrow = (a, b, y, from, to) => {
    let last = null;
    for (let x = from; x <= to; x += 0.01) {
      const p = front(x, y);
      if (!p) continue;
      const e = a.d(...p) - b.d(...p);
      if (last && last.e < 0 !== e < 0) return p;
      last = { e };
    }
    return null;
  };
  const between = [0.3, 0.16, 0, -0.18, -0.36, -0.54, -0.72, -0.88].map((y) => furrow(right, left, y, -0.35, 0.8)).filter(Boolean);
  const lad = [[0.33, 0.33, 0.36], ...between, [0.66, -1.04, 0.2]];

  // Fat fills the furrows, as on every real heart
  const drape = (points, above = 0, count = 40) => curve(points, count).map((p) => onto(s.d, p, above));
  const fat = (points, width, count = 26) => {
    const line = drape(points, -0.025, count);
    return pipe(line.map((p, i) => [...p, width * (0.7 + 0.45 * Math.sin((i / count) * Math.PI)) * (0.85 + 0.3 * noise(i * 0.9, 3, 7))]), count);
  };
  const ringRight = [[-0.2, 0.33, 0.44], [-0.4, 0.1, 0.42], [-0.62, -0.14, 0.32], [-0.72, -0.3, 0.06], [-0.55, -0.36, -0.22]];
  const pads = [fat(lad.slice(0, 7), 0.062), fat(ringRight, 0.075), fat([[0.32, 0.32, 0.36], [0.58, 0.2, 0.26], [0.78, 0.06, 0.0], [0.72, 0.05, -0.34]], 0.066)];
  for (const pad of pads) s.add(pad, { k: 0.075, color: CREAM, gloss: 0.86, weight: beat });

  const body = bake(paint(surface(s.d, [[-1.2, -1.32, -1.05], [1.2, 1.72, 0.95]], 0.037), s.look), s.d);
  const rims = tubes.flatMap((t, i) => t.open.map((end) => opening(end, mix3(vessels[i][1], CREAM, 0.08), { d: s.d })));

  // Coronary vessels
  const side = (p, next, sign) => unit(add(cross(gradient(s.d, ...p), unit(sub(next, p))), [0, 0, 0], 0).map((v) => v * sign));
  const lines = { red: [], blue: [] };
  const main = (points, r0, r1, list, { above = 0.35, count = 46 } = {}) => {
    const line = curve(points, count).map((p, i) => {
      const r = mix(r0, r1, i / count);
      return [...onto(s.d, p, r * above), r];
    });
    list.push(line);
    return line;
  };
  const twigs = (line, list, places) => {
    for (const [t, sign, size, r, seed, forks = 3] of places) {
      const i = Math.min(line.length - 2, Math.round(t * (line.length - 1)));
      const p = line[i].slice(0, 3), next = line[i + 1].slice(0, 3);
      const way = unit(add(side(p, next, sign), unit(sub(next, p)), 0.75));
      list.push(...grow(s.d, p, way, { length: size, radius: r, end: 0.007, wander: 0.34, branches: forks, spread: 0.75, seed, sink: 0.3, step: 0.04, inside: (x, y) => y < 0.42 }));
    }
  };
  const leftMain = main(lad, 0.034, 0.012, lines.red);
  twigs(leftMain, lines.red, [[0.2, -1, 0.8, 0.021, 3, 4], [0.38, -1, 0.72, 0.019, 11, 4], [0.56, -1, 0.5, 0.016, 5, 3], [0.3, 1, 0.42, 0.013, 8, 2], [0.5, 1, 0.4, 0.013, 21, 2], [0.68, 1, 0.3, 0.012, 23, 2]]);
  const rightMain = main(ringRight, 0.034, 0.02, lines.red);
  twigs(rightMain, lines.red, [[0.22, -1, 0.42, 0.015, 31, 3], [0.46, -1, 0.62, 0.018, 37, 4], [0.66, -1, 0.95, 0.021, 41, 4]]);
  const around = main([[0.33, 0.33, 0.36], [0.58, 0.21, 0.27], [0.8, 0.06, 0.02], [0.74, 0.04, -0.34]], 0.03, 0.018, lines.red);
  twigs(around, lines.red, [[0.5, -1, 0.85, 0.019, 53, 4], [0.8, -1, 0.75, 0.018, 59, 3]]);
  const beside = lad.slice(1, -1).map((p) => add(p, [0.075, 0.0, 0]));
  const vein = main([[0.42, 0.26, 0.34], ...beside, [0.6, -1.0, 0.26]], 0.024, 0.01, lines.blue, { above: 0.2 });
  twigs(vein, lines.blue, [[0.3, -1, 0.55, 0.013, 71, 3], [0.52, -1, 0.45, 0.012, 73, 2], [0.42, 1, 0.3, 0.01, 79, 2]]);

  // They move exactly like the muscle that they lie on
  const below = (...p) => s.look(...p).values[0];
  const hull = (line, color, sides) => bake(paint(tube(line, sides), color, { weight: below, gloss: 0.94 }), s.d, { strength: 0.55 });
  const thin = (line) => line[0][3] < 0.018;
  const cords = [
    ...lines.red.map((line) => hull(line, hex("#ff2f5b"), thin(line) ? 5 : 8)),
    ...lines.blue.map((line) => hull(line, hex("#4d6bff"), thin(line) ? 5 : 8)),
  ];

  const spot = (p) => ({ at: onto(s.d, p, 0.02), normal: gradient(s.d, ...p) });
  return {
    solid: merge(body, ...rims, ...cords),
    spots: {
      arteries: spot(lad[4]),
      valves: spot([-0.17, 0.42, 0.2]),
      aorta: spot([-0.18, 0.98, 0.26]),
      muscle: spot(onto(s.d, [0.72, -0.42, 0.3])),
    },
  };
}
