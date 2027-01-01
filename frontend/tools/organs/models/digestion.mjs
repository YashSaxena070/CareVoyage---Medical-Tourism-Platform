import { bake, merge, opening, paint, surface } from "../mesh.mjs";
import { bumps, clamp, curve, gradient, hex, layered, mix3, noise, onto, pipe, Scene, smooth, sphere, vessel } from "../sdf.mjs";
import { liverShape } from "./liver.mjs";

const ROSE = hex("#ff7f9e");
const PEACH = hex("#ffc0a4");
const WINE = hex("#c93468");
const LILAC = hex("#a98bff");
const GREEN = hex("#5fd39a");

/** Liver, gall bladder, stomach, colon and small intestine from the front. */
export default function digestion() {
  const s = new Scene();
  const soft = (a, b, scale = 3) => (x, y, z) => mix3(a, b, clamp(0.45 + layered(x * scale, y * scale, z * scale) * 1.1));

  // Large intestine: a frame with its typical pouches
  const frame = [[-0.42, -0.94, 0.02, 0.11], [-0.68, -0.78, 0.04, 0.135], [-0.7, -0.4, 0.04, 0.135], [-0.68, -0.02, 0.05, 0.13], [-0.36, -0.06, 0.18, 0.12], [0.0, -0.14, 0.22, 0.115], [0.4, -0.02, 0.14, 0.115], [0.7, 0.12, 0.0, 0.12], [0.74, -0.3, 0.0, 0.115], [0.7, -0.7, 0.03, 0.11], [0.48, -0.96, 0.08, 0.105], [0.2, -0.86, 0.06, 0.1], [0.04, -1.02, 0.0, 0.11], [0.02, -1.3, -0.02, 0.1]];
  const line = curve(frame, 90);
  let way = 0;
  const far = line.map((p, i) => (way += i ? Math.hypot(...[0, 1, 2].map((k) => p[k] - line[i - 1][k])) : 0));
  // Small rings: thick in the middle of every pouch, thin between them
  const pouch = (i) => Math.abs(Math.sin((far[i] / 0.17) * Math.PI)) ** 0.6;
  const colon = pipe(line.map((p, i) => [p[0], p[1], p[2], p[3] * (0.78 + 0.32 * pouch(i))]), 180);

  // Small intestine: loops from side to side, one row below the other
  const rows = [];
  for (let r = 0; r < 5; r++) for (let i = 0; i <= 5; i++) {
    const t = r % 2 ? 1 - i / 5 : i / 5, y = -0.27 - r * 0.125;
    rows.push([(t - 0.5) * 0.92 * (1 - Math.abs(r - 1.6) * 0.07), y + 0.055 * Math.sin(i * 2.9 + r * 1.7), 0.05 + 0.09 * Math.sin(i * 1.9 + r * 2.3), 0.074]);
  }
  s.add(bumps(pipe(rows, 200), (x, y, z) => 0.008 * noise(x * 30, y * 30, z * 30), 0.01), { color: soft(hex("#ffb3b0"), hex("#ff89a8"), 4), gloss: 0.94 });
  s.add(colon, { k: 0.012, color: soft(hex("#e85a8f"), LILAC, 2.4), gloss: 0.94 });

  // Stomach and the beginning of the gut
  const gullet = vessel([[0.1, 1.24, -0.1, 0.07], [0.1, 1.0, -0.12, 0.07], [0.18, 0.78, -0.08, 0.08]], { ends: ["first"], count: 8 });
  s.add(gullet, { k: 0.02, color: PEACH });
  s.add(sphere([0.46, 0.7, -0.08], 0.23), { k: 0.1, color: soft(ROSE, PEACH) });
  s.add(pipe([[0.44, 0.66, -0.06, 0.22], [0.5, 0.42, 0.0, 0.235], [0.34, 0.2, 0.06, 0.18], [0.1, 0.13, 0.08, 0.12], [-0.12, 0.2, 0.04, 0.08]], 18), { k: 0.1, color: soft(ROSE, PEACH), gloss: 0.94 });

  // Liver with its gall bladder
  const liver = liverShape((p) => [p[0] * 0.8 - 0.14, p[1] * 0.72 + 0.66, p[2] * 0.72 + 0.06], 0.74);
  s.add(liver, { k: 0.012, color: soft(WINE, hex("#ff6f92"), 2.4), gloss: 0.96 });
  s.add(pipe([[-0.22, 0.42, 0.2, 0.035], [-0.31, 0.32, 0.29, 0.065], [-0.4, 0.2, 0.33, 0.1], [-0.45, 0.12, 0.33, 0.1]], 10), { k: 0.012, color: (x, y) => mix3(GREEN, hex("#c5f7ae"), smooth(0.35, 0.05, y) * 0.6), gloss: 0.97 });

  const mesh = bake(paint(surface(s.d, [[-1.0, -1.4, -0.36], [0.92, 1.28, 0.5]], 0.034), s.look), s.d, { reach: 0.42 });
  const spot = (p) => {
    const at = onto(s.d, p, 0.01);
    return { at, normal: gradient(s.d, ...at, 0.03) };
  };
  return {
    solid: merge(mesh, ...gullet.open.map((end) => opening(end, PEACH, { d: s.d }))),
    spots: { colon: spot([0.74, -0.36, 0.2]), gallbladder: spot([-0.43, 0.15, 0.5]), liver: spot([-0.4, 0.75, 0.5]) },
  };
}
