import { bake, paint, surface } from "../mesh.mjs";
import { bumps, clamp, common, ellipsoid, folds, gradient, half, hex, join, layered, mix3, onto, pipe, Scene, smooth, sphere, turn } from "../sdf.mjs";

const PINK = hex("#ff8fba");
const LILAC = hex("#b18bff");
const BLUE = hex("#6f86ff");
const PEACH = hex("#ffb59b");
const DEEP = hex("#5b2bb8");

/** The front of the brain looks to +z. */
export default function brain() {
  const line = folds(27, 40, 5);
  const away = (x, y, z) => line(x + layered(x * 3, y * 3, z * 3, 2) * 0.08, y, z * 0.9);
  const furrow = (x, y, z) => Math.exp(-((away(x, y, z) / 0.019) ** 2));
  /** Rounded folds between narrow furrows */
  const depth = (x, y, z) => {
    const d = away(x, y, z);
    return 0.04 * Math.exp(-((d / 0.022) ** 2)) + 0.02 * (1 - smooth(0, 0.05, d));
  };

  const side = (s) => {
    const whole = join(
      0.22,
      ellipsoid([s * 0.28, 0.2, -0.05], [0.44, 0.54, 0.93]),
      ellipsoid([s * 0.27, 0.12, 0.42], [0.36, 0.44, 0.5]),
      ellipsoid([s * 0.3, 0.04, -0.62], [0.32, 0.36, 0.34]),
    );
    const temple = turn(ellipsoid([s * 0.5, -0.2, 0.2], [0.23, 0.22, 0.56]), "x", 10);
    const flat = common(0.16, common(0.12, whole, half([s * 0.012, 0, 0], [-s, 0, 0])), half([0, -0.26, 0], [0, -1, 0.12]));
    return bumps(join(0.045, flat, temple), (x, y, z) => -depth(x, y, z) * smooth(0.02, 0.12, Math.abs(x)), 0.02);
  };
  const lobes = (x, y, z) => {
    const front = smooth(-0.05, 0.4, z + y * 0.25), back = smooth(-0.35, -0.75, z), low = smooth(0.0, -0.14, y + 0.1 * z) * smooth(0.3, 0.42, Math.abs(x));
    let c = mix3(LILAC, PINK, front);
    c = mix3(c, BLUE, back);
    c = mix3(c, PEACH, low * 0.85);
    return mix3(c, DEEP, clamp(furrow(x, y, z) * 0.78));
  };

  const s = new Scene();
  s.add(side(-1), { color: lobes, gloss: 0.84 });
  s.add(side(1), { k: 0.012, color: lobes, gloss: 0.84 });
  const small = join(0.05, ellipsoid([-0.25, -0.42, -0.56], [0.33, 0.26, 0.34]), ellipsoid([0.25, -0.42, -0.56], [0.33, 0.26, 0.34]));
  const ridge = (x, y, z) => Math.sin((y - Math.abs(x) * 0.25 + (z + 0.56) * 0.25) * 62);
  s.add(bumps(small, (x, y, z) => 0.016 * ridge(x, y, z), 0.016), { k: 0.012, color: (x, y, z) => mix3(hex("#ffa3cf"), hex("#7a45d6"), smooth(0.2, -0.9, ridge(x, y, z))), gloss: 0.84 });
  const pale = hex("#ffd9d2");
  s.add(sphere([0, -0.36, -0.1], 0.17), { k: 0.05, color: pale });
  s.add(pipe([[0, -0.18, 0.0, 0.17], [0, -0.45, -0.12, 0.16], [0, -0.75, -0.24, 0.115], [0, -1.08, -0.3, 0.095]], 14), { k: 0.06, color: pale });

  const mesh = bake(paint(surface(s.d, [[-0.86, -1.22, -1.1], [0.86, 0.84, 1.05]], 0.0225), s.look), s.d, { reach: 0.4 });
  const spot = (p) => {
    const at = onto(s.d, p, 0.01);
    return { at, normal: gradient(s.d, ...at, 0.08) };
  };
  return { solid: mesh, spots: { cortex: spot([0.62, 0.38, 0.42]), deep: spot([0.66, -0.02, -0.05]), cerebellum: spot([0.5, -0.45, -0.72]) } };
}
