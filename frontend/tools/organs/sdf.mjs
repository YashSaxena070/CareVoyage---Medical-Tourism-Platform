/**
 * Shapes as distance functions: d(x, y, z) is negative inside a shape, zero on its surface and positive outside.
 * Points are passed as three numbers, because millions of them are needed and arrays would be slow.
 * Every shape also knows a sphere around itself, so that far away shapes can be skipped.
 */

export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const smooth = (lo, hi, v) => {
  const t = clamp((v - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a) => {
  const l = length(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
/** "#ff8800" as three numbers from 0 to 1. */
export const hex = (text) => [1, 3, 5].map((i) => parseInt(text.slice(i, i + 2), 16) / 255);

/** Random numbers that are the same in every run. */
export function random(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Shapes -----------------------------------------------------------------

const shape = (d, c, r) => ({ d, c, r });

export const sphere = (c, r) => shape((x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r, c, r);

export function ellipsoid(c, [rx, ry, rz]) {
  const d = (x, y, z) => {
    const px = x - c[0], py = y - c[1], pz = z - c[2];
    const k0 = Math.hypot(px / rx, py / ry, pz / rz);
    const k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
    return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
  };
  return shape(d, c, Math.max(rx, ry, rz));
}

export function box(c, [hx, hy, hz], round = 0) {
  const d = (x, y, z) => {
    const qx = Math.abs(x - c[0]) - hx + round, qy = Math.abs(y - c[1]) - hy + round, qz = Math.abs(z - c[2]) - hz + round;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round;
  };
  return shape(d, c, Math.hypot(hx, hy, hz));
}

/** A cylinder along the y axis with round edges. */
export function cylinder(c, r, h, round = 0) {
  const d = (x, y, z) => {
    const qx = Math.hypot(x - c[0], z - c[2]) - r + round, qy = Math.abs(y - c[1]) - h + round;
    return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - round;
  };
  return shape(d, c, Math.hypot(r, h));
}

/** Two spheres of different size and everything between them. */
export function cone(a, b, r1, r2 = r1) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2, srr = Math.sign(rr) * rr * rr;
  const d = (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const t = px * bx + py * by + pz * bz, u = t - l2;
    const cx = px * l2 - bx * t, cy = py * l2 - by * t, cz = pz * l2 - bz * t;
    const x2 = cx * cx + cy * cy + cz * cz, y2 = t * t * l2, z2 = u * u * l2, k = srr * x2;
    if (Math.sign(u) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(t) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + t * rr) * il2 - r1;
  };
  const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  return shape(d, c, Math.sqrt(l2) / 2 + Math.max(r1, r2));
}

export function torus(c, big, small) {
  return shape((x, y, z) => Math.hypot(Math.hypot(x - c[0], z - c[2]) - big, y - c[1]) - small, c, big + small);
}

/** A smooth curve through points. Each point is [x, y, z] or [x, y, z, radius]. */
export function curve(points, count = 24) {
  const at = (i) => points[Math.max(0, Math.min(points.length - 1, i))];
  const out = [];
  for (let s = 0; s <= count; s++) {
    const t = (s / count) * (points.length - 1), i = Math.min(points.length - 2, Math.floor(t)), f = t - i;
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push(p1.map((_, k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * f * f * f)));
  }
  return out;
}

/** A tube along a curve. The radius is the fourth number of each point. */
export function pipe(points, count = 24) {
  const line = curve(points, count);
  const pieces = line.slice(1).map((p, i) => cone(line[i], p, line[i][3], p[3]));
  const c = [0, 1, 2].map((k) => (Math.min(...line.map((p) => p[k])) + Math.max(...line.map((p) => p[k]))) / 2);
  const r = Math.max(...line.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) + p[3]));
  const d = (x, y, z) => {
    let best = Infinity;
    for (const q of pieces) {
      const bound = Math.hypot(x - q.c[0], y - q.c[1], z - q.c[2]) - q.r;
      if (bound < best) best = Math.min(best, q.d(x, y, z));
    }
    return best;
  };
  return { ...shape(d, c, r), line };
}

/** Everything on one side of a plane. `way` points out of the solid half. */
export const half = (at, way) => {
  const [x0, y0, z0] = unit(way);
  return shape((x, y, z) => (x - at[0]) * x0 + (y - at[1]) * y0 + (z - at[2]) * z0, at, Infinity);
};

/** Any formula as a shape. `c` and `r` describe a ball around it. */
export const formula = (d, c, r) => shape(d, c, r);

/** A flat band: pipes side by side. `across` is the direction of the width. */
export function band(points, across, width, { lanes = 3, count = 16, k = 0.05 } = {}) {
  const w = unit(across);
  return join(k, ...Array.from({ length: lanes }, (_, i) => pipe(points.map((p) => [...add(p.slice(0, 3), w, (i / (lanes - 1) - 0.5) * width), p[3]]), count)));
}

/** Cuts a shape off flat at a point; `way` points to the side that is taken away. */
export const cropped = (s, at, way) => shape((x, y, z) => Math.max(s.d(x, y, z), (x - at[0]) * way[0] + (y - at[1]) * way[1] + (z - at[2]) * way[2]), s.c, s.r);

/** A vessel: a pipe with flat ends. `ends` lists the ends that stay open: "first" and "last". `opening` in `mesh.mjs` closes the gap. */
export function vessel(points, { count = 18, ends = ["last"] } = {}) {
  let s = pipe(points, count);
  const open = [];
  for (const end of ends) {
    const [a, b] = end === "last" ? [s.line?.at(-2) ?? points.at(-2), points.at(-1)] : [points[1], points[0]];
    const way = unit(sub(b, a));
    open.push({ at: b.slice(0, 3), way, radius: b[3] });
    s = { ...cropped(s, add(b, way, -b[3] * 0.98), way), line: s.line };
  }
  return { ...s, open };
}

// --- Changing shapes --------------------------------------------------------

/** Turns a shape around a point. The axis is "x", "y" or "z", the angle is in degrees. */
export function turn(s, axis, degrees, pivot = s.c) {
  const a = (degrees * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  const back = (x, y, z) => (axis === "x" ? [x, y * cos + z * sin, z * cos - y * sin] : axis === "y" ? [x * cos - z * sin, y, z * cos + x * sin] : [x * cos + y * sin, y * cos - x * sin, z]);
  const on = (x, y, z) => (axis === "x" ? [x, y * cos - z * sin, z * cos + y * sin] : axis === "y" ? [x * cos + z * sin, y, z * cos - x * sin] : [x * cos - y * sin, y * cos + x * sin, z]);
  const c = add(on(s.c[0] - pivot[0], s.c[1] - pivot[1], s.c[2] - pivot[2]), pivot);
  const d = (x, y, z) => {
    const p = back(x - pivot[0], y - pivot[1], z - pivot[2]);
    return s.d(p[0] + pivot[0], p[1] + pivot[1], p[2] + pivot[2]);
  };
  return { ...shape(d, c, s.r), on: (p) => add(on(p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]), pivot) };
}

/** Adds small bumps: height(x, y, z) is subtracted from the distance. */
export const bumps = (s, height, most = 0.1) => shape((x, y, z) => {
  const d = s.d(x, y, z);
  return d > most * 2.5 ? d - most : d - height(x, y, z);
}, s.c, s.r + most);

export const move = (s, by) => shape((x, y, z) => s.d(x - by[0], y - by[1], z - by[2]), add(s.c, by), s.r);
export const mirror = (s) => shape((x, y, z) => s.d(-x, y, z), [-s.c[0], s.c[1], s.c[2]], s.r);
export const thicken = (s, by) => shape((x, y, z) => s.d(x, y, z) - by, s.c, s.r + by);
export const shell = (s, thickness) => shape((x, y, z) => Math.abs(s.d(x, y, z)) - thickness, s.c, s.r + thickness);

export const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const around = (list) => {
  const c = [0, 1, 2].map((k) => list.reduce((sum, s) => sum + s.c[k], 0) / list.length);
  return [c, Math.max(...list.map((s) => Math.hypot(s.c[0] - c[0], s.c[1] - c[1], s.c[2] - c[2]) + s.r))];
};
/** Joins shapes with a soft seam of the width k. */
export const join = (k, ...list) => shape((x, y, z) => list.reduce((d, s) => smin(d, s.d(x, y, z), k), 1e3), ...around(list));
export const cut = (k, s, ...tools) => shape((x, y, z) => tools.reduce((d, t) => -smin(-d, t.d(x, y, z), k), s.d(x, y, z)), s.c, s.r);
export const common = (k, a, b) => shape((x, y, z) => -smin(-a.d(x, y, z), -b.d(x, y, z), k), a.c, a.r);

// --- Noise ------------------------------------------------------------------

const hash = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Soft random values from -1 to 1. */
export function noise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10), w = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const n = (i, j, k) => hash(ix + i, iy + j, iz + k);
  const a = mix(mix(n(0, 0, 0), n(1, 0, 0), u), mix(n(0, 1, 0), n(1, 1, 0), u), v);
  const b = mix(mix(n(0, 0, 1), n(1, 0, 1), u), mix(n(0, 1, 1), n(1, 1, 1), u), v);
  return mix(a, b, w) * 2 - 1;
}
export const layered = (x, y, z, octaves = 3) => {
  let sum = 0, size = 0.5;
  for (let i = 0; i < octaves; i++, size *= 0.5, x *= 2.03, y *= 2.03, z *= 2.03) sum += noise(x, y, z) * size;
  return sum;
};

/** Many waves of one length in random directions. Where they cancel each other out, winding lines appear, like the folds of a brain. */
export function waves(frequency, count = 28, seed = 7) {
  const next = random(seed);
  const list = Array.from({ length: count }, () => {
    const z = next() * 2 - 1, a = next() * Math.PI * 2, r = Math.sqrt(1 - z * z);
    return [r * Math.cos(a) * frequency, r * Math.sin(a) * frequency, z * frequency, next() * Math.PI * 2];
  });
  const scale = Math.sqrt(2 / count);
  return (x, y, z) => {
    let sum = 0;
    for (const w of list) sum += Math.cos(x * w[0] + y * w[1] + z * w[2] + w[3]);
    return sum * scale;
  };
}

/** Like `waves`, but gives the distance to the nearest of these lines, so that all folds become equally wide. */
export function folds(frequency, count = 28, seed = 7) {
  const next = random(seed);
  const list = Array.from({ length: count }, () => {
    const z = next() * 2 - 1, a = next() * Math.PI * 2, r = Math.sqrt(1 - z * z);
    return [r * Math.cos(a) * frequency, r * Math.sin(a) * frequency, z * frequency, next() * Math.PI * 2];
  });
  const scale = Math.sqrt(2 / count);
  return (x, y, z) => {
    let sum = 0, dx = 0, dy = 0, dz = 0;
    for (const w of list) {
      const p = x * w[0] + y * w[1] + z * w[2] + w[3], s = Math.sin(p);
      sum += Math.cos(p);
      dx += s * w[0];
      dy += s * w[1];
      dz += s * w[2];
    }
    return Math.abs(sum) * scale / (Math.hypot(dx, dy, dz) * scale + frequency * 0.22);
  };
}

// --- A model made of parts --------------------------------------------------

/** Joins parts softly and remembers how much of each colour is left at a seam. */
export class Scene {
  parts = [];

  /**
   * `k` is the width of the soft seam. The others are values or functions of the position: `color`, `weight` (how much it moves),
   * `gloss` (0 dull, 1 wet) and `metal`.
   */
  add(s, { k = 0.03, color = [1, 1, 1], weight = 0, gloss = 0.8, metal = 0 } = {}) {
    this.parts.push({ s, k, color, values: [weight, gloss, metal], cut: false });
    return this;
  }
  /** Takes the shape away from everything that was added before. */
  cut(s, { k = 0.02, color } = {}) {
    this.parts.push({ s, k, color, cut: true });
    return this;
  }

  d = (x, y, z) => {
    let d = 1e3;
    for (const p of this.parts) {
      const { s, k } = p;
      const bound = Math.hypot(x - s.c[0], y - s.c[1], z - s.c[2]) - s.r;
      if (p.cut) {
        if (bound < k) d = -smin(-d, s.d(x, y, z), k);
      } else if (bound < d + k) d = d > 900 ? s.d(x, y, z) : smin(d, s.d(x, y, z), k);
    }
    return d;
  };

  /** Colour, weight, gloss and metal on the surface. */
  look = (x, y, z) => {
    let d = 1e3, color = [1, 1, 1], values = [0, 0.8, 0];
    const value = (v) => (typeof v === "function" ? v(x, y, z) : v);
    for (const { s, k, color: c, values: w, cut } of this.parts) {
      const e = s.d(x, y, z);
      if (cut) {
        if (c) color = mix3(color, value(c), smooth(-k, k, -d - e + k * 0.5) * (Math.abs(e) < 0.03 ? 1 : 0));
        d = -smin(-d, e, k);
        continue;
      }
      const t = d > 900 ? 1 : clamp(0.5 + (0.5 * (d - e)) / Math.max(k, 0.012));
      color = mix3(color, value(c), t);
      values = mix3(values, w.map(value), t);
      d = d > 900 ? e : smin(d, e, k);
    }
    return { color, values };
  };
}

/** The direction in which the distance grows. */
export function gradient(d, x, y, z, e = 0.004) {
  return unit([d(x + e, y, z) - d(x - e, y, z), d(x, y + e, z) - d(x, y - e, z), d(x, y, z + e) - d(x, y, z - e)]);
}
/** Moves a point onto the surface, or to a fixed distance above it. */
export function onto(d, p, above = 0, rounds = 6) {
  const h = 0.004;
  for (let i = 0; i < rounds; i++) {
    const [x, y, z] = p;
    const e = d(x, y, z) - above;
    if (Math.abs(e) < 1e-4) break;
    // In steep furrows the formula grows faster than the distance: then the steps must be smaller
    const g = [d(x + h, y, z) - d(x - h, y, z), d(x, y + h, z) - d(x, y - h, z), d(x, y, z + h) - d(x, y, z - h)].map((v) => v / (2 * h));
    p = add(p, g, (-e * 0.9) / Math.max(dot(g, g), 0.5));
  }
  return p;
}
