import { bake, coat, grow, merge, opening, paint, sheet, surface, tube } from "../mesh.mjs";
import { box, bumps, clamp, ellipsoid, gradient, hex, layered, mix, mix3, noise, onto, pipe, Scene, smooth, vessel } from "../sdf.mjs";

const SKIN = hex("#d8406f");
const ROSE = hex("#ff86a4");
const RED = hex("#f2294f");
const BLUE = hex("#4a63ff");
const GOLD = hex("#ffc56b");

/** Both kidneys with their vessels. The one on the right-hand side is cut open. */
export default function kidney() {
  const s = new Scene();
  // A bean: a thick bow that is open towards the middle
  const bean = (side) => bumps(pipe([[side * 0.62, 0.62, 0.0, 0.2], [side * 0.78, 0.46, 0.0, 0.285], [side * 0.85, 0.16, 0.02, 0.31], [side * 0.8, -0.14, 0.02, 0.29], [side * 0.64, -0.32, 0, 0.2]], 16), (x, y, z) => layered(x * 3, y * 3, z * 3) * 0.02, 0.02);
  const outside = (x, y, z) => mix3(mix3(SKIN, ROSE, clamp(0.35 + layered(x * 3, y * 3, z * 3))), hex("#9c6bff"), smooth(0.2, -0.5, y) * 0.5);

  // Inside: bark, pyramids and the basin in the middle
  const middle = [0.69, 0.16];
  const inside = (angle, part) => {
    const turn = angle / 0.62 + 0.5, ray = Math.abs((((turn % 1) + 1) % 1) - 0.5) * 2;
    // A pyramid: narrow towards the middle, wide and round towards the bark
    const width = smooth(0.3, 0.72, part) * 0.72 + 0.1;
    const pyramid = smooth(width + 0.09, width - 0.05, ray) * smooth(0.36, 0.42, part) * smooth(0.8 - ray * 0.08, 0.76 - ray * 0.08, part);
    const calyx = smooth(0.46, 0.4, part + ray * 0.1);
    let c = mix3(hex("#ff93ab"), hex("#ffb9b4"), noise(Math.cos(angle) * part * 16, Math.sin(angle) * part * 16, 1) * 0.5 + 0.5);
    c = mix3(c, mix3(hex("#b81f5c"), hex("#f4517f"), clamp(0.5 + 0.5 * Math.sin(angle * 74) + (part - 0.6) * 0.8)), pyramid);
    c = mix3(c, hex("#ffe9cd"), calyx);
    return mix3(c, SKIN, smooth(0.955, 0.985, part));
  };
  s.add(bean(-1), { color: outside, gloss: 0.94 });
  const open = bean(1);
  s.add(open, { k: 0.01, color: outside, gloss: 0.94 });
  // The front half is taken away; a finely drawn section lies on the cut
  s.cut(box([0.95, 0.16, 0.5], [0.62, 0.9, 0.5], 0.01), { k: 0.012 });
  const border = Array.from({ length: 160 }, (_, i) => {
    const a = (i / 160) * Math.PI * 2;
    let r = 0.04;
    while (r < 0.9 && open.d(middle[0] + Math.cos(a) * r, middle[1] + Math.sin(a) * r, 0) < 0) r += 0.004;
    return r - 0.008;
  });
  const reach = (u) => {
    const at = (((u % 1) + 1) % 1) * 160, i = Math.floor(at);
    return mix(border[i % 160], border[(i + 1) % 160], at - i);
  };
  const section = sheet((u, v) => {
    const a = u * Math.PI * 2, r = Math.max(0.0005, reach(u) * v);
    return [middle[0] + Math.cos(a) * r, middle[1] + Math.sin(a) * r, 0.006];
  }, 160, 26, { flip: true });
  section.p.forEach((_, i) => {
    const row = Math.floor(i / 160), angle = ((i % 160) / 160) * Math.PI * 2;
    section.n[i] = [0, 0, 1];
    section.color[i] = inside(angle > Math.PI ? angle - Math.PI * 2 : angle, row / 26);
    section.values[i] = [0, 0.9, 0];
  });

  // The two great vessels, the branches to the kidneys and the ureters
  const parts = [];
  const pipeOf = (points, color, options = {}) => {
    const v = vessel(points, options);
    s.add(v, { k: 0.035, color, gloss: 0.92 });
    parts.push([v, color]);
  };
  pipeOf([[0.1, 1.12, -0.12, 0.125], [0.1, 0.4, -0.12, 0.12], [0.1, -0.3, -0.1, 0.115], [0.1, -0.95, -0.06, 0.11]], RED, { ends: ["first", "last"] });
  pipeOf([[-0.16, 1.12, -0.08, 0.135], [-0.16, 0.4, -0.08, 0.135], [-0.16, -0.3, -0.06, 0.13], [-0.16, -0.95, -0.04, 0.125]], BLUE, { ends: ["first", "last"] });
  pipeOf([[0.1, 0.26, -0.1, 0.07], [0.32, 0.27, -0.06, 0.06], [0.58, 0.2, -0.03, 0.05]], RED, { ends: [] });
  pipeOf([[0.08, 0.26, -0.16, 0.07], [-0.2, 0.3, -0.24, 0.06], [-0.6, 0.2, -0.08, 0.05]], RED, { ends: [] });
  pipeOf([[-0.14, 0.1, 0.0, 0.08], [0.12, 0.11, 0.06, 0.07], [0.36, 0.1, 0.0, 0.065], [0.58, 0.08, -0.03, 0.055]], BLUE, { ends: [] });
  pipeOf([[-0.16, 0.08, -0.02, 0.08], [-0.4, 0.08, 0.02, 0.07], [-0.62, 0.08, 0.02, 0.06]], BLUE, { ends: [] });
  for (const side of [-1, 1]) {
    pipeOf([[side * 0.64, 0.06, -0.04, 0.1], [side * 0.5, -0.14, -0.05, 0.055], [side * 0.44, -0.5, -0.02, 0.042], [side * 0.4, -0.95, 0.02, 0.042]], GOLD, { ends: ["last"], count: 16 });
    s.add(ellipsoid([side * 0.5, 0.86, 0.0], [0.2, 0.12, 0.13]), { k: 0.05, color: GOLD, gloss: 0.88 });
  }

  const body = bake(paint(surface(s.d, [[-1.2, -1.0, -0.42], [1.2, 1.16, 0.42]], 0.034), s.look), s.d);
  bake(section, s.d, { strength: 0.8 });
  const cords = [
    ...grow(s.d, [-0.66, 0.2, 0.26], [-1, 0.5, 0.2], { length: 0.7, radius: 0.016, end: 0.006, wander: 0.4, branches: 5, spread: 0.9, seed: 3, step: 0.035 }),
    ...grow(s.d, [-0.66, 0.1, 0.26], [-1, -0.6, 0.2], { length: 0.7, radius: 0.016, end: 0.006, wander: 0.4, branches: 5, spread: 0.9, seed: 14, step: 0.035 }),
  ].map((line) => coat(tube(line, 6), s.d, hex("#ff4a6e"), { gloss: 0.94 }, { strength: 0.5 }));

  const spot = (p) => {
    const at = onto(s.d, p, 0.01);
    return { at, normal: gradient(s.d, ...at, 0.03) };
  };
  return {
    solid: merge(body, section, ...parts.flatMap(([v, color]) => v.open.map((end) => opening(end, color, { d: s.d }))), ...cords),
    spots: { kidney: spot([-0.86, 0.2, 0.4]), inside: { at: [0.86, 0.24, 0.02], normal: [0, 0, 1] }, vessels: spot([0.1, 0.55, 0.1]) },
  };
}
