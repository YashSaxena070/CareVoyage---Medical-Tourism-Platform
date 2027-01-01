import { bake, coat, glass, merge, paint, sheet, surface } from "../mesh.mjs";
import { add, bumps, clamp, cross, ellipsoid, formula, half, hex, join, layered, mix, mix3, pipe, Scene, sphere, turn, unit } from "../sdf.mjs";

const STEEL = hex("#cbd5f2");
const GOLD = hex("#ffcf8a");

/** A hip with an artificial joint. The bones are glass, so that cup, head and stem show inside them. */
export default function hip() {
  const head = [-0.22, 0.42, 0.02], R = 0.215;
  const out = unit([-0.62, 0.72, 0.12]);
  const s = new Scene();
  s.add(sphere(head, R), { color: hex("#ff86ae"), gloss: 1 });
  // Cup and its lining: half shells with their opening towards the leg
  const u0 = unit(cross(out, [0, 0, 1])), v0 = cross(out, u0);
  const bowl = (small, big, open, color, look) => {
    const middle = (small + big) / 2, half = (big - small) / 2;
    // Along the outside, around the rim and back on the inside
    const line = [...[0.02, 0.3, 0.6, 0.85, 1].map((t) => [t * open, big]), ...[45, 90, 135].map((a) => [open + (Math.sin((a * Math.PI) / 180) * half) / middle, middle + Math.cos((a * Math.PI) / 180) * half]), ...[1, 0.85, 0.6].map((t) => [t * open, small])];
    const mesh = sheet((u, v) => {
      const at = Math.min(line.length - 1.0001, v * (line.length - 1)), i = Math.floor(at), f = at - i;
      const a = mix(line[i][0], line[i + 1][0], f), r = mix(line[i][1], line[i + 1][1], f), t = u * Math.PI * 2;
      const across = add(add([0, 0, 0], u0, Math.cos(t)), v0, Math.sin(t));
      return add(add(head, out, Math.cos(a) * r), across, Math.sin(a) * r);
    }, 64, line.length - 1, { flip: true });
    return coat(mesh, s.d, color, look, { strength: 0.5 });
  };

  // Neck and stem, flattened from front to back
  const flat = (shape, by) => formula((x, y, z) => shape.d(x, y, (z - 0.02) * by + 0.02) / by, shape.c, shape.r);
  s.add(pipe([[head[0] + 0.1, head[1] - 0.12, 0.02, 0.062], [0.03, 0.17, 0.02, 0.066]], 6), { k: 0.012, color: STEEL, metal: 1, gloss: 0.92 });
  s.add(flat(pipe([[0.03, 0.17, 0.02, 0.085], [0.13, 0.06, 0.02, 0.12], [0.2, -0.12, 0.02, 0.115], [0.235, -0.4, 0.02, 0.08], [0.245, -0.72, 0.02, 0.048]], 20), 1.45), { k: 0.03, color: (x, y) => mix3(GOLD, STEEL, clamp((0.02 - y) * 6)), metal: 1, gloss: 0.86 });
  const body = bake(paint(surface(s.d, [[-0.58, -0.86, -0.34], [0.38, 0.78, 0.38]], 0.0215), s.look), s.d, { strength: 0.8 });
  const cup = [bowl(R + 0.012, R + 0.052, 1.52, hex("#eef4ff"), { gloss: 0.95 }), bowl(R + 0.056, R + 0.108, 1.44, STEEL, { metal: 1, gloss: 0.84 })];

  // Bones
  const rough = (shape) => bumps(shape, (x, y, z) => 0.014 * layered(x * 3, y * 3, z * 3), 0.014);
  const thigh = join(
    0.12,
    pipe([[head[0] + 0.02, head[1] - 0.02, 0.02, 0.2], [0.0, 0.22, 0.02, 0.15], [0.2, 0.08, 0.02, 0.2]], 8),
    ellipsoid([0.36, 0.25, 0.0], [0.15, 0.21, 0.17]),
    sphere([0.07, -0.16, -0.06], 0.085),
    pipe([[0.21, 0.05, 0.02, 0.2], [0.24, -0.3, 0.02, 0.165], [0.25, -0.62, 0.02, 0.155], [0.255, -0.98, 0.02, 0.155]], 12),
  );
  const pelvis = join(
    0.13,
    sphere([-0.31, 0.5, 0.01], 0.35),
    turn(ellipsoid([-0.44, 1.02, -0.06], [0.52, 0.42, 0.09]), "z", 16),
    pipe([[-0.34, 0.62, -0.04, 0.2], [-0.42, 0.85, -0.06, 0.17]], 4),
    pipe([[-0.42, 0.42, 0.1, 0.13], [-0.72, 0.28, 0.2, 0.09], [-0.98, 0.16, 0.24, 0.1]], 8),
    pipe([[-0.36, 0.28, -0.1, 0.15], [-0.46, -0.04, -0.14, 0.125], [-0.6, -0.22, -0.06, 0.1], [-0.82, -0.08, 0.12, 0.075], [-0.98, 0.1, 0.22, 0.09]], 12),
  );
  // The ball of the thigh bone was replaced: the socket keeps a hollow for the cup
  const socket = formula((x, y, z) => Math.max(pelvis.d(x, y, z), R + 0.1 - Math.hypot(x - head[0], y - head[1], z - head[2])), pelvis.c, pelvis.r);
  const cutNeck = formula((x, y, z) => Math.max(thigh.d(x, y, z), half([0.02, 0.18, 0.02], [-0.72, 0.68, 0]).d(x, y, z)), thigh.c, thigh.r);
  const clear = (shape, box, color) => glass(surface(rough(shape).d, box, 0.042), color, { density: 0.17 });
  const crest = add([-0.62, 1.1, 0.06], [0, 0, 0]);
  return {
    solid: merge(body, ...cup),
    glass: merge(clear(socket, [[-1.16, -0.4, -0.5], [0.16, 1.5, 0.5]], hex("#dfe6ff")), clear(cutNeck, [[-0.2, -1.16, -0.3], [0.56, 0.52, 0.32]], hex("#d6dcff"))),
    spots: { joint: { at: add(head, unit([0.35, 0.05, 0.93]), R), normal: unit([0.35, 0.05, 0.93]) }, stem: { at: [0.21, -0.2, 0.1], normal: [0.1, 0, 0.99] }, pelvis: { at: crest, normal: [-0.1, 0.1, 0.99] } },
    middle: [-0.26, 0.2, 0],
  };
}
