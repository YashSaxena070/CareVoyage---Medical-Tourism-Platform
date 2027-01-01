import { bake, coat, glass, merge, paint, surface, tube } from "../mesh.mjs";
import { clamp, curve, formula, hex, layered, mix, mix3, noise, pipe, random, Scene, smooth, sphere } from "../sdf.mjs";

const SKIN = hex("#ffc3b0");
const ROSE = hex("#ff7ba3");
const GOLD = hex("#ffcf7d");
const HAIR = hex("#ff9a6b");

/** A block of skin: upper skin, the clear layer below with hair roots, glands and vessels, and the fat at the bottom. */
export default function skin() {
  const W = 1.02, D = 0.56;
  const next = random(8);
  const s = new Scene();
  const edge = (x, z) => Math.max(Math.abs(x) - W, Math.abs(z) - D);
  const wave = (x, z) => 0.03 * Math.sin(x * 13 + 1) * Math.cos(z * 12) + 0.012 * noise(x * 8, 0, z * 8);
  const hairs = [[-0.74, 0.22], [-0.42, -0.2], [-0.08, 0.26], [0.27, -0.14], [0.6, 0.24], [0.84, -0.24]];
  const dip = (x, z) => hairs.reduce((sum, [hx, hz]) => sum + Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / 0.004), 0);
  s.add(formula((x, y, z) => {
    const top = 0.44 + 0.014 * layered(x * 5, 3, z * 5) - 0.05 * dip(x, z), low = 0.31 + wave(x, z) - 0.1 * dip(x, z);
    const e = 0.035, a = edge(x, z) + e, b = Math.max(y - top, low - y) + e;
    return (Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - e) * 0.85;
  }, [0, 0.37, 0], 1.2), { color: (x, y, z) => mix3(mix3(ROSE, SKIN, smooth(0.31, 0.4, y)), [1, 1, 1], 0.1 + 0.12 * noise(x * 9, y * 9, z * 9)), gloss: 0.82 });

  // Fat: packed globes, cut off at the sides
  const globes = [];
  for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) for (let k = 0; k < 2; k++) {
    globes.push([mix(-W, W, (i + (j % 2) * 0.5) / 8.5), -0.62 - k * 0.2, mix(-D, D, j / 4), 0.135 + next() * 0.025]);
  }
  s.add(formula((x, y, z) => {
    let d = 9;
    for (const [a, b, c, r] of globes) d = Math.min(d, Math.hypot(x - a - 0.03 * (y + 0.7), y - b, z - c) - r);
    return Math.max(d, edge(x, z), -0.86 - y);
  }, [0, -0.7, 0], 1.25), { k: 0.012, color: (x, y, z) => mix3(GOLD, hex("#ff9f8a"), clamp(0.35 + layered(x * 3, y * 3, z * 3))), gloss: 0.95 });

  // Roots, glands and the small muscles that raise the hair
  hairs.forEach(([x, z], i) => {
    s.add(pipe([[x + 0.03, -0.5, z, 0.075], [x + 0.025, -0.4, z, 0.07], [x + 0.02, -0.2, z, 0.05], [x + 0.01, 0.1, z, 0.045], [x, 0.36, z, 0.042]], 12), { k: 0.03, color: (px, y) => mix3(hex("#ff5f8f"), hex("#ffb3c4"), smooth(-0.5, 0.1, y)), gloss: 0.94 });
    const side = i % 2 ? -1 : 1;
    for (const [a, b, c, r] of [[0.075, 0.08, 0, 0.05], [0.11, 0.02, 0.03, 0.045], [0.12, 0.11, -0.02, 0.04]]) s.add(sphere([x + a * side, b, z + c], r), { k: 0.03, color: GOLD, gloss: 0.97 });
    s.add(pipe([[x - side * 0.02, -0.18, z, 0.022], [x - side * 0.12, 0.05, z, 0.026], [x - side * 0.22, 0.32, z, 0.018]], 8), { k: 0.02, color: hex("#d9558f"), gloss: 0.9 });
  });
  const body = bake(paint(surface(s.d, [[-1.04, -0.88, -0.58], [1.04, 0.5, 0.58]], 0.036), s.look), s.d, { reach: 0.4 });

  const cords = [];
  const cord = (points, color, count = 30, sides = 7) => cords.push(coat(tube(curve(points, count), sides), s.d, color, { gloss: 0.95 }, { strength: 0.5 }));
  hairs.forEach(([x, z], i) => {
    const lean = 0.16 + 0.07 * Math.sin(i * 2);
    cord([[x + 0.03, -0.42, z, 0.02], [x + 0.01, 0.1, z, 0.022], [x, 0.44, z, 0.022], [x + lean * 0.35, 0.72, z + 0.03, 0.02], [x + lean, 0.98, z + 0.07, 0.015], [x + lean * 1.9, 1.16 + 0.05 * Math.cos(i * 3), z + 0.1, 0.005]], mix3(HAIR, hex("#ffd2a0"), (i % 3) * 0.3), 34, 8);
  });
  // Vessels: one main line each, with loops up to the upper skin
  for (const [color, z, y] of [[hex("#ff2f5b"), 0.42, -0.4], [hex("#4d6bff"), 0.34, -0.46]]) {
    cord([[-W, y, z, 0.026], [-0.5, y + 0.04, z, 0.026], [0, y - 0.02, z, 0.026], [0.5, y + 0.05, z, 0.026], [W, y, z, 0.026]], color, 40, 8);
  }
  for (let i = 0; i < 8; i++) {
    const x = mix(-0.9, 0.9, i / 7) + (next() - 0.5) * 0.06, h = 0.2 + next() * 0.05;
    cord([[x, -0.39, 0.42, 0.014], [x + 0.02, -0.1, 0.43, 0.011], [x, h, 0.44, 0.009], [x + 0.035, h + 0.045, 0.43, 0.008]], hex("#ff4a6e"), 14, 5);
    cord([[x + 0.035, h + 0.045, 0.43, 0.008], [x + 0.07, h, 0.42, 0.009], [x + 0.08, -0.1, 0.38, 0.011], [x + 0.1, -0.44, 0.34, 0.014]], hex("#6a83ff"), 14, 5);
  }
  // A sweat gland: a small ball of thread with its way out
  const coil = Array.from({ length: 26 }, (_, i) => [0.44 + 0.075 * Math.cos(i * 1.15) * (1 - i / 60), -0.34 + 0.08 * Math.sin(i * 0.83), 0.12 + 0.07 * Math.sin(i * 1.15), 0.02]);
  cord([...coil, [0.44, -0.12, 0.14, 0.015], [0.46, 0.1, 0.15, 0.014], [0.43, 0.42, 0.16, 0.013]], hex("#8fd8ff"), 150, 6);

  const block = formula((x, y, z) => {
    const e = 0.03, a = edge(x, z) + e, b = Math.max(y - 0.33 - wave(x, z), -0.58 - y) + e;
    return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - e;
  }, [0, -0.1, 0], 1.3);
  const jelly = glass(surface(block.d, [[-1.04, -0.62, -0.58], [1.04, 0.4, 0.58]], 0.07), (x, y) => mix3(hex("#ff9cbb"), hex("#ffc2b0"), smooth(-0.5, 0.3, y)), { density: 0.42 });
  return {
    solid: merge(body, ...cords),
    glass: jelly,
    spots: { hair: { at: [-0.06, 0.6, 0.3], normal: [-0.1, 0.2, 0.97] }, root: { at: [-0.05, -0.4, 0.36], normal: [0, 0, 1] }, surface: { at: [0.42, 0.45, 0.2], normal: [0.1, 0.8, 0.6] } },
  };
}
