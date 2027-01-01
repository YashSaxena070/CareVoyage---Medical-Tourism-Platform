import { bake, merge, opening, paint, surface } from "../mesh.mjs";
import { bumps, clamp, common, ellipsoid, gradient, half, hex, join, layered, mix3, onto, pipe, Scene, smooth, vessel } from "../sdf.mjs";

const WINE = hex("#c52f63");
const ROSE = hex("#ff7f98");
const VIOLET = hex("#8d5cff");
const GREEN = hex("#5fd39a");

/** The liver from the front, with the gall bladder below it. Also used by the model of the digestive system. */
export function liverShape(place = (p) => p, size = 1) {
  const e = (c, r) => ellipsoid(place(c), r.map((v) => v * size));
  const lobes = join(0.42 * size, e([-0.42, 0.06, -0.02], [0.72, 0.62, 0.46]), e([-0.72, -0.2, 0], [0.4, 0.44, 0.38]), e([0.32, 0.26, 0.06], [0.58, 0.34, 0.32]), e([0.78, 0.36, 0.06], [0.34, 0.17, 0.2]));
  // The lower side is cut off at a slant, as if it leaned on the stomach
  return common(0.14 * size, lobes, half(place([0, -0.16, 0]), [0.5, -1, -0.28]));
}

export default function liver() {
  const s = new Scene();
  const body = bumps(liverShape(), (x, y, z) => 0.022 * layered(x * 2.6, y * 2.6, z * 2.6) - 0.05 * smooth(0.05, 0, Math.abs(x - 0.16 + (y - 0.3) * 0.12)) * smooth(-0.2, 0.2, z + y * 0.4), 0.02);
  s.add(body, { color: (x, y, z) => mix3(mix3(WINE, ROSE, clamp(0.3 + layered(x * 2.4, y * 2.4, z * 2.4) * 0.9)), VIOLET, smooth(0.1, -0.9, y + x * 0.3) * 0.6), gloss: 0.96 });
  // The band between the lobes
  s.add(pipe([[0.17, 0.62, 0.2, 0.012], [0.17, 0.4, 0.37, 0.02], [0.2, 0.1, 0.4, 0.02], [0.21, -0.02, 0.36, 0.03]], 12), { k: 0.05, color: hex("#ffe3dc"), gloss: 0.9 });
  const bag = pipe([[-0.18, -0.24, 0.1, 0.045], [-0.26, -0.33, 0.2, 0.085], [-0.4, -0.5, 0.29, 0.145], [-0.5, -0.63, 0.32, 0.15]], 14);
  s.add(bag, { k: 0.02, color: (x, y) => mix3(GREEN, hex("#b7f3a8"), smooth(-0.3, -0.7, y) * 0.6), gloss: 0.97 });

  const tubes = [
    [vessel([[-0.1, -0.16, 0.05, 0.11], [0.02, -0.42, 0.08, 0.1], [0.08, -0.74, 0.08, 0.1], [0.1, -1.02, 0.06, 0.1]]), hex("#4a63ff")],
    [vessel([[0.02, -0.16, 0.12, 0.06], [0.18, -0.36, 0.2, 0.055], [0.24, -0.66, 0.2, 0.052], [0.32, -0.94, 0.16, 0.052]]), hex("#f2294f")],
    [vessel([[-0.18, -0.24, 0.1, 0.04], [-0.1, -0.4, 0.22, 0.045], [-0.08, -0.68, 0.24, 0.05], [-0.1, -0.98, 0.2, 0.05]]), GREEN],
    [vessel([[-0.12, 0.3, -0.36, 0.15], [-0.12, 0.62, -0.32, 0.14], [-0.12, 0.9, -0.28, 0.14]]), hex("#3f57ec")],
    [vessel([[-0.12, 0.0, -0.4, 0.15], [-0.14, -0.5, -0.34, 0.14], [-0.14, -0.96, -0.28, 0.14]]), hex("#3f57ec")],
  ];
  for (const [shape, color] of tubes) s.add(shape, { k: 0.04, color, gloss: 0.93 });

  const mesh = bake(paint(surface(s.d, [[-1.18, -1.04, -0.56], [1.14, 0.92, 0.56]], 0.036), s.look), s.d);
  const spot = (p) => {
    const at = onto(s.d, p, 0.01);
    return { at, normal: gradient(s.d, ...at, 0.03) };
  };
  return {
    solid: merge(mesh, ...tubes.flatMap(([shape, color]) => shape.open.map((end) => opening(end, color, { d: s.d })))),
    spots: { liver: spot([-0.55, 0.15, 0.5]), gallbladder: spot([-0.46, -0.58, 0.5]), vessels: spot([0.24, -0.6, 0.3]) },
  };
}
