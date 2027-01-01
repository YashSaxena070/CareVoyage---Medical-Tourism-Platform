import { bake, coat, glass, grow, merge, opening, paint, surface, tube } from "../mesh.mjs";
import { add, bumps, clamp, curve, gradient, hex, layered, mix3, onto, pipe, Scene, smooth, sphere, thicken, unit, vessel } from "../sdf.mjs";

const ROSE = hex("#ff7e9d");
const PEACH = hex("#ffb7a3");
const WINE = hex("#d63a78");
const LILAC = hex("#b58cff");

/** The part that stays after a sleeve operation is solid, the part that is taken away is glass. */
export default function stomach() {
  const gullet = [[0.02, 1.34, -0.1, 0.095], [0.08, 1.05, -0.06, 0.095], [0.13, 0.78, 0, 0.11]];
  const gut = [[-0.52, -0.5, 0.04, 0.13], [-0.74, -0.32, 0, 0.135], [-0.92, -0.42, -0.06, 0.135], [-0.94, -0.78, -0.12, 0.13], [-0.72, -1.05, -0.14, 0.13], [-0.4, -1.08, -0.12, 0.125]];
  const whole = new Scene();
  whole.add(pipe(gullet.slice(1), 10), { color: PEACH });
  whole.add(sphere([0.42, 0.78, -0.04], 0.36), { k: 0.16 });
  whole.add(pipe([[0.36, 0.7, 0, 0.36], [0.44, 0.3, 0.02, 0.41], [0.38, -0.1, 0.04, 0.38], [0.14, -0.42, 0.06, 0.29], [-0.2, -0.58, 0.06, 0.2], [-0.52, -0.5, 0.04, 0.12]], 22), { k: 0.2 });

  const folds = (x, y, z) => layered(x * 3.2, y * 3.2, z * 3.2) * 0.02;
  const skin = (x, y, z) => mix3(mix3(ROSE, PEACH, clamp(0.45 + layered(x * 3, y * 3, z * 3))), LILAC, smooth(-0.2, -1.0, y - x * 0.4) * 0.7);
  const s = new Scene();
  s.add(vessel(gullet, { ends: ["first"], count: 10 }), { color: skin, gloss: 0.92 });
  s.add(bumps(pipe([[0.13, 0.78, 0, 0.12], [0.16, 0.5, 0.02, 0.155], [0.14, 0.12, 0.05, 0.17], [0.0, -0.22, 0.07, 0.185], [-0.24, -0.5, 0.06, 0.185], [-0.52, -0.5, 0.04, 0.12]], 22), folds, 0.03), { k: 0.08, color: skin, gloss: 0.92 });
  const duct = vessel(gut, { count: 26 });
  s.add(bumps(duct, (x, y) => 0.012 * Math.sin((x * 1.4 + y) * 34), 0.012), { k: 0.05, color: (x, y, z) => mix3(skin(x, y, z), PEACH, 0.3), gloss: 0.92 });

  const body = bake(paint(surface(s.d, [[-1.12, -1.28, -0.34], [0.5, 1.4, 0.36]], 0.032), s.look), s.d);

  // Staples along the new edge
  const edge = curve([[0.26, 0.76, 0.03], [0.34, 0.5, 0.05], [0.33, 0.12, 0.09], [0.21, -0.26, 0.12], [-0.04, -0.6, 0.11], [-0.28, -0.72, 0.08]], 30).map((p) => onto(s.d, p, 0.004));
  const staples = edge.slice(1, -1).map((p, i) => {
    const way = unit(gradient(s.d, ...p)), along = unit(add(edge[i + 2], edge[i], -1));
    const a = add(p, along, -0.019), b = add(p, along, 0.019);
    return coat(tube([[...add(a, way, -0.004), 0.0095], [...add(a, way, 0.012), 0.0095], [...add(b, way, 0.012), 0.0095], [...add(b, way, -0.004), 0.0095]], 6), s.d, hex("#e8ecff"), { gloss: 0.9, metal: 1 }, { strength: 0.4 });
  });

  // Vessels on the inner curve
  const cords = [
    ...grow(s.d, [-0.02, 0.62, 0.05], [0.1, -1, 0.1], { length: 1.2, radius: 0.02, end: 0.008, wander: 0.2, branches: 6, spread: 0.9, seed: 5, step: 0.035 }),
    ...grow(s.d, [-0.45, -0.38, 0.1], [1, 0.1, 0.2], { length: 0.6, radius: 0.016, end: 0.007, wander: 0.25, branches: 4, spread: 0.9, seed: 9, step: 0.035 }),
  ].map((line) => coat(tube(line, 6), s.d, WINE, { gloss: 0.94 }, { strength: 0.5 }));

  const hull = glass(surface(thicken(whole, 0.02).d, [[-0.7, -1.0, -0.6], [1.0, 1.3, 0.6]], 0.06), (x, y) => mix3(hex("#ff8fb6"), hex("#a9a4ff"), smooth(0.9, -0.6, y)), {
    density: 0.34,
    // Only the part beside the sleeve is glass; where both lie on each other, nothing is drawn
    strength: (x, y, z) => smooth(0.025, 0.09, s.d(x, y, z)),
  });
  const spot = (p) => {
    const at = onto(s.d, p, 0.01);
    return { at, normal: gradient(s.d, ...at) };
  };
  const far = onto(whole.d, [0.86, 0.3, 0.2]);
  return {
    solid: merge(body, ...s.parts.flatMap((p) => p.s.open ?? []).map((end) => opening(end, mix3(ROSE, PEACH, 0.5), { d: s.d })), ...duct.open.map((end) => opening(end, mix3(ROSE, LILAC, 0.5), { d: s.d })), ...cords, ...staples),
    glass: hull,
    spots: { sleeve: spot([0.1, 0.1, 0.3]), removed: { at: far, normal: gradient(whole.d, ...far) } },
  };
}
