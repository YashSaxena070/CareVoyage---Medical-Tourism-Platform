/**
 * Builds the 3D models of the website: `npm run organs` for all, `npm run organs -- heart knee` for some.
 * Every model is a formula in `models/`. The results go to `public/organs`, their places and names to `features/organ/models.json`.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { pack } from "./mesh.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const target = join(here, "../../public/organs");
const index = process.env.ORGAN_INDEX ?? join(here, "../../features/organ/models.json");
const wanted = process.argv.slice(2);
const names = readdirSync(join(here, "models")).map((file) => file.replace(".mjs", "")).filter((name) => !wanted.length || wanted.includes(name));

mkdirSync(target, { recursive: true });
const known = existsSync(index) ? JSON.parse(readFileSync(index, "utf8")) : {};
for (const name of names) {
  const start = performance.now();
  const { default: build } = await import(pathToFileURL(join(here, "models", `${name}.mjs`)).href);
  const model = build();
  // Put the model into the middle and give every model the same size
  const all = [model.solid, model.glass].filter(Boolean);
  const low = [0, 1, 2].map((k) => Math.min(...all.map((m) => m.p.reduce((v, p) => Math.min(v, p[k]), Infinity))));
  const high = [0, 1, 2].map((k) => Math.max(...all.map((m) => m.p.reduce((v, p) => Math.max(v, p[k]), -Infinity))));
  const middle = model.middle ?? low.map((v, k) => (v + high[k]) / 2);
  const scale = 1 / Math.max(...low.map((v, k) => Math.max(high[k] - middle[k], middle[k] - v)));
  const place = (p) => p.map((v, k) => (v - middle[k]) * scale);
  for (const m of all) m.p = m.p.map(place);
  const { file, corners, faces } = pack({ solid: model.solid, glass: model.glass });

  const hash = createHash("sha256").update(file).digest("hex").slice(0, 8);
  for (const old of readdirSync(target)) if (new RegExp(`^${name}\\.[0-9a-f]{8}\\.organ$`).test(old)) rmSync(join(target, old));
  writeFileSync(join(target, `${name}.${hash}.organ`), file);
  const round = (p) => p.map((v) => Math.round(v * 1000) / 1000);
  known[name] = {
    ...known[name],
    file: `${name}.${hash}.organ`,
    spots: Object.fromEntries(Object.entries(model.spots).map(([key, s]) => [key, { at: round(place(s.at)), normal: round(s.normal) }])),
  };
  console.log(`${name}: ${corners} corners, ${faces} faces, ${Math.round(file.length / 1024)} kB, ${((performance.now() - start) / 1000).toFixed(1)} s`);
}
writeFileSync(index, `${JSON.stringify(Object.fromEntries(Object.entries(known).sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`);
