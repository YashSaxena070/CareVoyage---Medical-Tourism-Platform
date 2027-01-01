import { gzipSync } from "node:zlib";
import { add, clamp, cross, dot, gradient, mix3, onto, random, sub, unit } from "./sdf.mjs";

/**
 * A surface: positions, normals, and what the shader wants to know about every corner. Faces have four corners [a, b, c, d]
 * and are drawn as the triangles a b c and a c d. For a single triangle, d is the same as c.
 */
export class Mesh {
  p = [];
  n = [];
  color = [];
  /** Weight, gloss and metal, see `Scene.add`. */
  values = [];
  shade = [];
  thin = [];
  faces = [];
  /** The number of corners. */
  get size() {
    return this.p.length;
  }
}

/**
 * Turns a distance function into triangles of equal size ("surface nets"). The corners are then moved exactly onto the surface.
 * `box` is [[x0, y0, z0], [x1, y1, z1]], `cell` the length of an edge.
 */
export function surface(d, box, size, { relax = 3, normal = 0.005 } = {}) {
  // For quick looks while working on a model: ORGAN_DRAFT=2 makes the triangles twice as long
  const cell = size * Number(process.env.ORGAN_DRAFT ?? 1);
  // Some room around the shape: at the very edge there are no faces
  const lo = box[0].map((v) => v - cell * 2.5), hi = box[1].map((v) => v + cell * 2.5);
  const [nx, ny, nz] = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1);
  const values = new Float32Array(nx * ny * nz).fill(NaN);
  const at = (i, j, k) => i + nx * (j + ny * k);
  const B = 8, half = B * cell * 0.867;
  // Blocks that are far away from the surface are not looked at in detail
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const far = d(lo[0] + (i + B / 2) * cell, lo[1] + (j + B / 2) * cell, lo[2] + (k + B / 2) * cell);
    const skip = Math.abs(far) > half * 1.7;
    for (let c = k; c <= Math.min(k + B, nz - 1); c++) for (let b = j; b <= Math.min(j + B, ny - 1); b++) for (let a = i; a <= Math.min(i + B, nx - 1); a++) {
      const q = at(a, b, c);
      if (skip) values[q] = Number.isNaN(values[q]) ? far : values[q];
      else if (Number.isNaN(values[q]) || Math.abs(values[q]) > half * 0.85) values[q] = d(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell);
    }
  }

  const ids = new Int32Array(nx * ny * nz).fill(-1);
  const mesh = new Mesh();
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = corner.map(([a, b, c]) => values[at(i + a, j + b, k + c)]);
    const inside = v.reduce((sum, e) => sum + (e < 0 ? 1 : 0), 0);
    if (inside === 0 || inside === 8) continue;
    let x = 0, y = 0, z = 0, count = 0;
    for (const [a, b] of edges) {
      if (v[a] < 0 === v[b] < 0) continue;
      const t = v[a] / (v[a] - v[b]);
      x += corner[a][0] + (corner[b][0] - corner[a][0]) * t;
      y += corner[a][1] + (corner[b][1] - corner[a][1]) * t;
      z += corner[a][2] + (corner[b][2] - corner[a][2]) * t;
      count++;
    }
    ids[at(i, j, k)] = mesh.p.length;
    mesh.p.push([lo[0] + (i + x / count) * cell, lo[1] + (j + y / count) * cell, lo[2] + (k + z / count) * cell]);
  }

  // One direction after the other and front before back: so neighbours in the list look alike, which packs well
  const directions = [
    [[1, 0, 0], [[0, -1, -1], [0, 0, -1], [0, 0, 0], [0, -1, 0]]],
    [[0, 1, 0], [[-1, 0, -1], [-1, 0, 0], [0, 0, 0], [0, 0, -1]]],
    [[0, 0, 1], [[-1, -1, 0], [0, -1, 0], [0, 0, 0], [-1, 0, 0]]],
  ];
  for (const [[x, y, z], corners] of directions) for (const front of [true, false]) {
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const v = values[at(i, j, k)] < 0;
      if (v !== front || v === values[at(i + x, j + y, k + z)] < 0) continue;
      const [a, b, c, e] = corners.map(([p, q, r]) => ids[at(i + p, j + q, k + r)]);
      if (a >= 0 && b >= 0 && c >= 0 && e >= 0) mesh.faces.push(front ? [a, b, c, e] : [a, e, c, b]);
    }
  }

  // Pull every corner towards the middle of its neighbours, so that no thin triangles are left
  const near = mesh.p.map(() => new Set());
  for (const face of mesh.faces) face.forEach((a, i) => near[a].add(face[(i + 1) % 4]).add(face[(i + 3) % 4]));
  mesh.p = mesh.p.map((p) => onto(d, p));
  for (let round = 0; round < relax; round++) {
    mesh.p = mesh.p.map((p, i) => {
      if (near[i].size < 3) return p;
      let m = [0, 0, 0];
      for (const q of near[i]) m = add(m, mesh.p[q], 1 / near[i].size);
      return onto(d, mix3(p, m, 0.55), 0, 3);
    });
  }
  mesh.n = mesh.p.map((p) => gradient(d, ...p, normal));
  return mesh;
}

/** A tube along a line of [x, y, z, radius]. Both ends are round. */
export function tube(line, sides = 8) {
  const mesh = new Mesh();
  let side = null;
  const rings = [];
  const ring = (c, t, r, tilt = 0) => {
    const along = unit(t);
    side ??= unit(cross(along, Math.abs(along[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    side = unit(sub(side, add([0, 0, 0], along, dot(side, along))));
    const up = cross(along, side), start = mesh.p.length;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, out = add(add([0, 0, 0], side, Math.cos(a)), up, Math.sin(a));
      mesh.p.push(add(c, out, r));
      mesh.n.push(unit(add(add([0, 0, 0], out, Math.cos(tilt)), along, Math.sin(tilt))));
    }
    rings.push(start);
  };
  const last = line.length - 1;
  const way = (i) => sub(line[Math.min(last, i + 1)], line[Math.max(0, i - 1)]);
  for (const a of [1.35, 0.8]) ring(add(line[0], unit(way(0)), -Math.sin(a) * line[0][3]), way(0), Math.cos(a) * line[0][3], -a);
  line.forEach((p, i) => ring(p, way(i), p[3]));
  for (const a of [0.8, 1.35]) ring(add(line[last], unit(way(last)), Math.sin(a) * line[last][3]), way(last), Math.cos(a) * line[last][3], a);
  for (let r = 1; r < rings.length; r++) for (let i = 0; i < sides; i++) {
    mesh.faces.push([rings[r - 1] + i, rings[r - 1] + ((i + 1) % sides), rings[r] + ((i + 1) % sides), rings[r] + i]);
  }
  for (const [start, flip] of [[rings[0], true], [rings.at(-1), false]]) for (let i = 1; i < sides - 1; i++) mesh.faces.push(flip ? [start, start + i + 1, start + i, start + i] : [start, start + i, start + i + 1, start + i + 1]);
  return mesh;
}

/** A surface from a function of two numbers from 0 to 1. The first one goes around when `round` is set. */
export function sheet(f, across, along, { round = true, flip = false } = {}) {
  const mesh = new Mesh();
  const row = across + (round ? 0 : 1), e = 1e-3;
  for (let j = 0; j <= along; j++) for (let i = 0; i < row; i++) {
    const u = i / across, v = j / along;
    mesh.p.push(f(u, v));
    // At a pole all corners of a row meet in one point, which has no slope. The one next to it has
    const w = Math.min(1 - 2 * e, Math.max(2 * e, v));
    const n = unit(cross(sub(f(u + e, w), f(u - e, w)), sub(f(u, w + e), f(u, w - e))));
    mesh.n.push(flip ? n.map((x) => -x) : n);
  }
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) {
    const [a, b, c, e2] = [j * row + i, j * row + ((i + 1) % row), (j + 1) * row + ((i + 1) % row), (j + 1) * row + i];
    mesh.faces.push(flip ? [a, e2, c, b] : [a, b, c, e2]);
  }
  return mesh;
}

/**
 * The open end of a vessel: a sleeve over the pipe, a round rim and the dark inside. `at` is the middle of the end, `way` points
 * out of the vessel. The pipe itself stops a little earlier, see `vessel` in `sdf.mjs`.
 */
export function opening({ at, way, radius }, color, { d, wall = 0.22, sides = 24, inside = mix3(color, [0.1, 0.01, 0.12], 0.82) } = {}) {
  const out = unit(way);
  const u = unit(cross(out, Math.abs(out[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(out, u);
  const small = (radius * wall) / 2, big = radius * 1.03 - small;
  const round = [0, 35, 70, 105, 140, 180].map((a) => (a * Math.PI) / 180).map((a) => [big + small * Math.cos(a), small * Math.sin(a), Math.cos(a), Math.sin(a), 0.5]);
  // [distance from the middle, height, slope of the normal outwards, upwards, how far inside]
  const profile = [
    [radius * 0.97, -radius * 1.6, 1, 0, 0],
    [radius * 1.015, -radius * 1.1, 1, 0, 0],
    [radius * 1.03, -radius * 0.35, 1, 0, 0],
    ...round,
    [big - small, -radius * 0.3, -1, 0.15, 0.8],
    [(big - small) * 0.8, -radius * 0.72, -0.7, 0.7, 1],
    [0.0001, -radius * 0.85, 0, 1, 1],
  ];
  const mesh = new Mesh();
  for (const [r, h, across, up, deep] of profile) for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2, side = add(add([0, 0, 0], u, Math.cos(a)), v, Math.sin(a));
    mesh.p.push(add(add(at, side, r), out, h));
    mesh.n.push(unit(add(add([0, 0, 0], side, across), out, up)));
    mesh.color.push(deep > 0.5 ? mix3(color, inside, deep) : mix3(color, [1, 0.93, 0.93], deep * 0.55));
    mesh.values.push([0, deep > 0.5 ? 0.35 : 0.92, 0]);
    mesh.shade.push(deep > 0.5 ? 1 - deep * 0.8 : 1);
    const solid = (depth) => clamp((radius - Math.abs(radius - depth)) / depth);
    mesh.thin.push(deep > 0.5 ? 0.1 : 1 - (solid(0.05) + solid(0.12) + solid(0.22)) / 3);
  }
  for (let r = 1; r < profile.length; r++) for (let i = 0; i < sides; i++) {
    mesh.faces.push([(r - 1) * sides + i, (r - 1) * sides + ((i + 1) % sides), r * sides + ((i + 1) % sides), r * sides + i]);
  }
  if (d) {
    // The outside lies in the same shadow as the vessel
    const { shade, thin } = mesh;
    bake(mesh, d);
    mesh.shade = mesh.shade.map((v, i) => (i < sides * 9 ? v : shade[i]));
    mesh.thin = thin;
  }
  return mesh;
}

/** Light that reaches every corner (0 dark, 1 free) and how thin the shape is behind it. */
export function bake(mesh, d, { reach = 0.55, strength = 1 } = {}) {
  const ways = Array.from({ length: 26 }, (_, i) => {
    const z = 1 - (2 * (i + 0.5)) / 26, a = i * 2.399963, r = Math.sqrt(1 - z * z);
    return [r * Math.cos(a), r * Math.sin(a), z];
  });
  const steps = [0.06, 0.13, 0.24, 0.42, 0.68, 1].map((s) => s * reach);
  mesh.p.forEach((p, i) => {
    const n = mesh.n[i], from = add(p, n, 0.012);
    let light = 0, all = 0;
    for (const w of ways) {
      const c = dot(w, n);
      if (c < 0.08) continue;
      let open = 1;
      for (const t of steps) {
        const e = d(from[0] + w[0] * t, from[1] + w[1] * t, from[2] + w[2] * t);
        open = Math.min(open, clamp(e / (t * 0.42)));
        if (open <= 0) break;
      }
      light += open * c;
      all += c;
    }
    mesh.shade[i] = clamp(1 - (1 - light / all) * strength);
    const deep = [0.05, 0.12, 0.22].map((t) => clamp(-d(p[0] - n[0] * t, p[1] - n[1] * t, p[2] - n[2] * t) / t));
    mesh.thin[i] = 1 - (deep[0] + deep[1] + deep[2]) / 3;
  });
  return mesh;
}

/** Paints a mesh and puts it into the shadow of a shape. */
export const coat = (mesh, d, look, values, options) => bake(paint(mesh, look, values), d, options);

/** Glass has no shadow. `density` (0 to 1) says how much it hides, `strength` how clearly it shows at all. */
export function glass(mesh, color, { density = 0.1, strength = 1, gloss = 0.95 } = {}) {
  paint(mesh, color, { gloss });
  const value = (v, p) => (typeof v === "function" ? v(...p) : v);
  mesh.shade = mesh.p.map((p) => value(strength, p));
  mesh.thin = mesh.p.map((p) => value(density, p));
  return mesh;
}

/** Gives every corner its look: a function of the position (such as `Scene.look`) or a fixed colour with weight, gloss and metal. */
export function paint(mesh, look, { weight = 0, gloss = 0.8, metal = 0 } = {}) {
  mesh.p.forEach((p, i) => {
    const v = typeof look === "function" ? look(...p) : look;
    mesh.color[i] = Array.isArray(v) ? v : v.color;
    mesh.values[i] = Array.isArray(v) ? [weight, gloss, metal].map((w) => (typeof w === "function" ? w(...p) : w)) : v.values;
  });
  return mesh;
}

export function merge(...list) {
  const all = new Mesh();
  for (const m of list) {
    const start = all.size;
    for (const key of ["p", "n", "color", "values", "shade", "thin"]) for (const v of m[key]) all[key].push(v);
    for (const f of m.faces) all.faces.push(f.map((i) => i + start));
  }
  return all;
}

/** Lets vessels grow over a surface: they follow it, wander a little and branch. Returns lines of [x, y, z, radius]. */
export function grow(d, start, way, { length: total = 1, radius = 0.02, end = radius * 0.35, wander = 0.5, step = 0.03, branches = 0, spread = 0.9, seed = 1, sink = 0.35, inside = () => true, depth = 2 } = {}) {
  const next = random(seed);
  const lines = [];
  const run = (p, t, size, r0, r1, forks, level) => {
    const line = [];
    const steps = Math.max(4, Math.round(size / step));
    let bend = 0;
    const at = new Set(Array.from({ length: forks }, (_, i) => Math.round(steps * (0.18 + (0.72 * (i + 0.3 + next() * 0.5)) / Math.max(1, forks)))));
    for (let i = 0; i <= steps; i++) {
      const r = r0 + (r1 - r0) * (i / steps);
      p = onto(d, p, r * (1 - 2 * sink), 4);
      if (!inside(...p)) break;
      line.push([...p, r]);
      const n = gradient(d, ...p);
      bend = bend * 0.72 + (next() - 0.5) * wander;
      t = unit(sub(t, add([0, 0, 0], n, dot(t, n))));
      t = unit(add(t, cross(n, t), bend));
      if (at.has(i) && level < depth) {
        const turn = (next() < 0.5 ? -1 : 1) * spread * (0.7 + next() * 0.6);
        const w = unit(add(t, cross(n, t), Math.tan(Math.min(1.3, Math.abs(turn))) * Math.sign(turn)));
        run(p, w, size * (1 - i / steps) * (0.5 + next() * 0.4) + step * 4, r * 0.72, r1 * 0.8, Math.max(0, Math.round(forks * 0.5)), level + 1);
      }
      p = add(p, t, step);
    }
    if (line.length > 3) lines.push(line);
  };
  run(start, way, total, radius, end, branches, 0);
  return lines;
}

// --- File -------------------------------------------------------------------

const zigzag = (v) => (v << 1) ^ (v >> 31);
/** Neighbours in the list are neighbours on the surface, so differences are small and pack well. */
const planes = (rows, width, bytes) => {
  const out = Buffer.alloc(rows.length * width * bytes);
  let at = 0;
  for (let c = 0; c < width; c++) {
    // Differences of single bytes go around the clock, so that they fit into one byte again
    const codes = rows.map((r, i) => {
      const step = r[c] - (i ? rows[i - 1][c] : 0);
      return zigzag(bytes === 1 ? ((step + 128) & 255) - 128 : step);
    });
    for (let b = 0; b < bytes; b++) for (const v of codes) out[at++] = (v >> (8 * b)) & 255;
  }
  return out;
};
/** A direction as two numbers: the ball is unfolded onto a square. */
function octahedron([x, y, z]) {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z);
  if (!(s > 0)) throw new Error("A corner of the model has no direction");
  let u = x / s, v = y / s;
  if (z < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)];
  return [Math.round(u * 255), Math.round(v * 255)];
}

/** A whole number in as few bytes as possible. */
const short = (value, to) => {
  let v = zigzag(value);
  while (v > 127) {
    to.push((v & 127) | 128);
    v >>>= 7;
  }
  to.push(v);
};

/**
 * One file per model: a line of JSON, then the corners and faces column by column, all packed with gzip.
 * `solid` is drawn first, `glass` is transparent and drawn on top.
 */
export function pack({ solid, glass, ...info }) {
  const all = glass ? merge(solid, glass) : solid;
  const size = Math.max(...all.p.map((p) => Math.max(...p.map(Math.abs))));
  // The eye does not see finer steps between neighbours, but the file would grow
  const step = (v, by) => Math.min(255, Math.round((clamp(v) * 255) / by) * by);
  const faces = [];
  for (let c = 0; c < 4; c++) all.faces.forEach((f, i) => {
    const code = (g) => (c ? g[c] - g[0] : g[0]);
    short(code(f) - (i ? code(all.faces[i - 1]) : 0), faces);
  });
  const head = Buffer.from(`${JSON.stringify({ ...info, size, corners: all.size, solid: solid.faces.length, glass: glass?.faces.length ?? 0 })}\n`);
  const body = Buffer.concat([
    head,
    planes(all.p.map((p) => p.map((v) => Math.round((v / size) * 1023))), 3, 2),
    planes(all.n.map(octahedron), 2, 2),
    planes(all.color.map((c, i) => [...c.map((v) => step(v, 3)), step(all.shade[i], 6), step(all.thin[i], 10), ...all.values[i].map((v) => step(v, 5))]), 8, 1),
    Buffer.from(faces),
  ]);
  return { file: gzipSync(body, { level: 9 }), corners: all.size, faces: all.faces.length };
}
