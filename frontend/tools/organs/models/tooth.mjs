import { bake, coat, glass, merge, paint, sheet, surface } from "../mesh.mjs";
import { box, cone, cylinder, ellipsoid, formula, gradient, hex, join, layered, mix, mix3, onto, pipe, Scene, smooth, sphere } from "../sdf.mjs";

const ENAMEL = hex("#fdfcff");
const ROOT = hex("#ffdcb8");
const GUM = hex("#ff6f9c");

/** Two molars in the gum, and between them an implant: screw, connecting piece and crown, a little apart from each other. */
export default function tooth() {
  const crown = (s, x, y, width = 0.3) => {
    const shape = join(
      0.14,
      box([x, y + 0.02, 0], [width, 0.2, width * 0.94], 0.15),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => sphere([x + a * width * 0.52, y + 0.17, b * width * 0.48], 0.13)),
      ellipsoid([x, y - 0.16, 0], [width * 0.86, 0.2, width * 0.8]),
    );
    s.add(shape, { k: 0.02, color: (px, py) => mix3(ENAMEL, ROOT, smooth(y - 0.1, y - 0.34, py) * 0.55), gloss: 0.97 });
    s.cut(join(0.03, pipe([[x - width * 0.75, y + 0.34, 0.01, 0.03], [x, y + 0.235, -0.015, 0.045], [x + width * 0.75, y + 0.34, 0.01, 0.03]], 8), pipe([[x, y + 0.34, -width * 0.75, 0.03], [x + 0.015, y + 0.235, 0, 0.045], [x, y + 0.34, width * 0.75, 0.03]], 8)), { k: 0.06, color: hex("#d9d3f2") });
  };
  const s = new Scene();
  for (const [x, lean] of [[-0.74, 1], [0.74, -1]]) {
    const at = (px, py, pz, r) => [x + px * lean, py, pz, r];
    for (const root of [
      [at(-0.12, 0.16, 0.08, 0.17), at(-0.18, -0.2, 0.1, 0.125), at(-0.17, -0.55, 0.06, 0.08), at(-0.1, -0.84, 0.01, 0.03)],
      [at(0.12, 0.16, 0.06, 0.17), at(0.17, -0.2, 0.08, 0.12), at(0.15, -0.5, 0.05, 0.075), at(0.07, -0.76, 0.0, 0.03)],
      [at(0.0, 0.16, -0.1, 0.16), at(0.02, -0.22, -0.15, 0.11), at(0.04, -0.56, -0.12, 0.065), at(0.05, -0.74, -0.08, 0.03)],
    ]) s.add(pipe(root, 14), { k: 0.09, color: (px, py) => mix3(ROOT, hex("#ff9f9f"), smooth(-0.2, -0.9, py) * 0.6), gloss: 0.82 });
    crown(s, x, 0.4);
  }
  crown(s, 0, 0.78, 0.29);
  const teeth = bake(paint(surface(s.d, [[-1.08, -0.92, -0.36], [1.08, 1.12, 0.36]], 0.03), s.look), s.d, { reach: 0.4 });

  // Implant: a screw whose thread fades out at both ends
  const all = new Scene();
  all.parts.push(...s.parts);
  const low = -0.72, high = 0.1;
  const profile = (v) => mix(0.055, 0.155, smooth(0, 0.42, v));
  const thread = sheet((u, v) => {
    const y = mix(low, high, v), turn = (((v * 11 - u) % 1) + 1) % 1;
    const tooth = Math.max(0, 1 - Math.abs(turn - 0.5) * 3.2);
    const r = v <= 0 ? 0.004 : profile(v) + 0.042 * tooth * smooth(0.02, 0.12, v) * smooth(1, 0.9, v);
    return [Math.cos(u * Math.PI * 2) * r, y, Math.sin(u * Math.PI * 2) * r];
  }, 36, 132, { flip: true });
  coat(thread, all.d, hex("#c8d2f0"), { gloss: 0.88, metal: 1 }, { strength: 0.3 });
  const post = new Scene();
  post.add(cylinder([0, 0.115, 0], 0.158, 0.035, 0.015), { color: hex("#c8d2f0"), metal: 1, gloss: 0.9 });
  post.add(cone([0, 0.2, 0], [0, 0.34, 0], 0.115, 0.088), { k: 0.02, color: hex("#ffd58a"), metal: 1, gloss: 0.9 });
  post.add(cylinder([0, 0.4, 0], 0.075, 0.06, 0.02), { k: 0.02, color: hex("#ffd58a"), metal: 1, gloss: 0.9 });
  const joint = bake(paint(surface(post.d, [[-0.2, 0.05, -0.2], [0.2, 0.5, 0.2]], 0.022), post.look), post.d, { strength: 0.6 });

  // Gum with its curved edge around every tooth, and the bone below
  const arch = (x) => Math.max(...[-0.74, 0, 0.74].map((c) => Math.exp(-(((x - c) / 0.2) ** 4))));
  const block = formula((x, y, z) => {
    const top = 0.2 - 0.09 * arch(x) + 0.02 * layered(x * 4, 0, z * 4), bottom = -0.98;
    const qx = Math.abs(x) - 1.12 + 0.12, qz = Math.abs(z) - 0.44 + 0.12, qy = Math.max(y - top, bottom - y) + 0.12;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - 0.12;
  }, [0, -0.4, 0], 1.4);
  const gum = glass(surface(block.d, [[-1.14, -1.0, -0.46], [1.14, 0.26, 0.46]], 0.055), (x, y) => mix3(GUM, hex("#ffcfa8"), smooth(-0.1, -0.34, y)), { density: (x, y) => 0.5 - 0.12 * smooth(0, -0.5, y), strength: 1 });

  const spot = (p) => {
    const at = onto(s.d, p, 0.01);
    return { at, normal: gradient(s.d, ...at, 0.03) };
  };
  return { solid: merge(teeth, thread, joint), glass: gum, spots: { implant: { at: [0, -0.2, 0.2], normal: [0, 0, 1] }, crown: spot([0.1, 0.8, 0.3]), tooth: spot([-0.74, 0.45, 0.3]) } };
}
