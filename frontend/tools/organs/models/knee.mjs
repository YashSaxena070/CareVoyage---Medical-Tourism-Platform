import { bake, glass, paint, surface } from "../mesh.mjs";
import { band, box, clamp, ellipsoid, formula, gradient, hex, join, layered, mix3, noise, onto, pipe, Scene, smooth, sphere } from "../sdf.mjs";

const BONE = hex("#fff4e8");
const SHADE = hex("#c5b4ff");
const ICE = hex("#8ec5ff");
const CORD = hex("#ffd7e2");
const ACL = hex("#ff3f7f");

/** A knee from the front. The knee cap and its tendon are glass, so that the cruciate ligaments behind them show. */
export default function knee() {
  const s = new Scene();
  const bone = (x, y, z) => mix3(BONE, SHADE, clamp(0.1 + layered(x * 4, y * 4, z * 4) * 0.35));
  const joint = (x, y, z) => mix3(bone(x, y, z), ICE, smooth(0.27, 0.16, y - z * 0.42));

  // Thigh bone with its two rolls and the groove in front
  s.add(pipe([[0.03, 0.98, -0.02, 0.165], [0.01, 0.76, -0.01, 0.165], [0, 0.5, 0, 0.22]], 12), { color: bone, gloss: 0.72 });
  s.add(ellipsoid([-0.235, 0.21, -0.06], [0.215, 0.29, 0.33]), { k: 0.16, color: joint, gloss: 0.88 });
  s.add(ellipsoid([0.235, 0.21, -0.06], [0.205, 0.28, 0.32]), { k: 0.1, color: joint, gloss: 0.88 });
  s.add(ellipsoid([0, 0.36, 0.1], [0.3, 0.23, 0.2]), { k: 0.1, color: joint, gloss: 0.88 });
  s.cut(pipe([[0, 0.66, 0.36, 0.07], [0, 0.4, 0.37, 0.09], [0, 0.14, 0.3, 0.09], [0, -0.05, 0.1, 0.1]], 12), { k: 0.09 });
  s.cut(ellipsoid([0, 0.0, -0.12], [0.1, 0.24, 0.4]), { k: 0.05 });

  // Shin bone, calf bone
  const shin = (x, y, z) => mix3(bone(x, y, z), ICE, smooth(-0.21, -0.15, y) * 0.9);
  s.add(join(0.12, box([0, -0.25, -0.02], [0.45, 0.085, 0.29], 0.08), pipe([[0, -0.34, -0.02, 0.25], [0.0, -0.6, 0.01, 0.185], [0, -0.8, 0.0, 0.16], [0, -0.96, 0, 0.158]], 14), sphere([0.0, -0.56, 0.17], 0.075), sphere([0, -0.19, -0.04], 0.07)), { k: 0.008, color: shin, gloss: 0.8 });
  s.add(pipe([[0.4, -0.44, -0.16, 0.085], [0.42, -0.62, -0.15, 0.058], [0.4, -0.84, -0.13, 0.055], [0.39, -1.02, -0.12, 0.058]], 14), { k: 0.02, color: bone, gloss: 0.72 });

  // Menisci: two open rings
  for (const side of [-1, 1]) {
    s.add(formula((x, y, z) => {
      const px = x - side * 0.235, pz = z + 0.03, r = Math.hypot(px, pz * 0.86);
      const gap = Math.max(0, side * -px - 0.12);
      return Math.hypot(r - 0.17, (y + 0.125) * (1.5 - (r - 0.17) * 3)) - 0.052 + gap * 0.4;
    }, [side * 0.235, -0.12, -0.03], 0.3), { k: 0.012, color: hex("#5b8dff"), gloss: 0.97 });
  }

  // Ligaments
  const fibre = (color) => (x, y, z) => mix3(color, [1, 1, 1], clamp(0.12 + 0.2 * noise(x * 40, y * 5, z * 40)));
  s.add(band([[-0.05, -0.17, 0.13, 0.042], [0.0, -0.01, 0.04, 0.038], [0.09, 0.2, -0.16, 0.042]], [1, 0, 0.3], 0.065, { k: 0.03 }), { k: 0.02, color: fibre(ACL), gloss: 0.94 });
  s.add(band([[0.03, -0.24, -0.3, 0.035], [0.0, 0.0, -0.16, 0.032], [-0.09, 0.17, 0.04, 0.036]], [1, 0, 0], 0.05, { k: 0.02 }), { k: 0.02, color: fibre(hex("#ff9d6b")), gloss: 0.94 });
  s.add(band([[-0.43, 0.26, -0.03, 0.036], [-0.475, 0.02, -0.01, 0.034], [-0.46, -0.22, 0.01, 0.036], [-0.25, -0.62, 0.05, 0.036]], [0, 0, 1], 0.13, { k: 0.04 }), { k: 0.02, color: fibre(CORD), gloss: 0.92 });
  s.add(band([[0.42, 0.26, -0.06, 0.036], [0.47, 0.0, -0.09, 0.034], [0.475, -0.24, -0.13, 0.034], [0.42, -0.42, -0.15, 0.038]], [0, 0, 1], 0.06, { k: 0.04 }), { k: 0.02, color: fibre(CORD), gloss: 0.92 });

  const body = bake(paint(surface(s.d, [[-0.56, -1.1, -0.46], [0.56, 1.16, 0.4]], 0.0275), s.look), s.d, { reach: 0.42 });

  const cap = join(
    0.07,
    ellipsoid([0, 0.33, 0.48], [0.185, 0.215, 0.085]),
    band([[0, 0.98, 0.25, 0.04], [0, 0.76, 0.34, 0.044], [0, 0.52, 0.45, 0.044]], [1, 0, 0], 0.22, { lanes: 4, k: 0.07 }),
    band([[0, 0.14, 0.46, 0.034], [0, -0.16, 0.38, 0.034], [0, -0.52, 0.24, 0.034]], [1, 0, 0], 0.13, { k: 0.06 }),
  );
  const clear = glass(surface(cap.d, [[-0.26, -0.62, 0.1], [0.26, 1.12, 0.62]], 0.034), hex("#cfdcff"), { density: 0.2 });
  const spot = (p) => {
    const at = onto(s.d, p, 0.01);
    return { at, normal: gradient(s.d, ...at, 0.03) };
  };
  return { solid: body, glass: clear, spots: { cartilage: spot([-0.26, 0.12, 0.3]), ligament: { at: [-0.03, -0.09, 0.14], normal: [0, 0.1, 0.99] }, meniscus: spot([0.36, -0.13, 0.2]) } };
}
