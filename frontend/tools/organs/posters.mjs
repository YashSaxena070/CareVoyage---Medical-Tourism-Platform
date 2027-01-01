/**
 * Takes a still picture of every model with the renderer of the website: `npm run organs:posters`.
 * They show before the 3D view is ready, on devices without WebGL, and on the cards. Needs Edge or Chrome (`E2E_BROWSER`).
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { stripTypeScriptTypes } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

const here = dirname(fileURLToPath(import.meta.url));
const code = join(here, "../../features/organ");
const target = join(here, "../../public/organs");
const index = JSON.parse(readFileSync(join(code, "models.json"), "utf8"));
const moods = JSON.parse(readFileSync(join(code, "moods.json"), "utf8"));
const wanted = process.argv.slice(2);
const names = Object.keys(index).filter((name) => !wanted.length || wanted.includes(name));
const SIZES = [["poster", 960, 0.84], ["thumb", 384, 0.82], ["icon", 128, 0.84]];

const script = (file) => stripTypeScriptTypes(readFileSync(join(code, `${file}.ts`), "utf8")).replace(/from "\.\/(\w+)"/g, 'from "/$1.js"');
const server = createServer((request, response) => {
  const path = (request.url ?? "/").slice(1);
  response.setHeader("content-type", path.endsWith(".js") ? "text/javascript" : path.endsWith(".organ") ? "application/octet-stream" : "text/html");
  if (path.endsWith(".js")) response.end(script(path.slice(0, -3)));
  else if (path.endsWith(".organ")) response.end(readFileSync(join(target, path)));
  else response.end("<!doctype html><title>posters</title>");
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));

const browser = await chromium.launch({ channel: process.env.E2E_BROWSER ?? "msedge" });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/`);
for (const name of names) {
  const { pictures, places, reach } = await page.evaluate(async ({ file, mood, sizes, spots }) => {
    const { CLOSER, DISTANCE, LENS, OrganRenderer } = await import("/renderer.js");
    const { load, POSITION_STEPS } = await import("/model.js");
    const model = await load(`/${file}`);
    const pictures = [], places = {};
    // How far it reaches to the side when somebody turns it around, as a share of the picture
    let far = 0;
    for (let i = 0; i < model.positions.length; i += 3) far = Math.max(far, Math.hypot(model.positions[i], model.positions[i + 2]));
    far *= (model.size / POSITION_STEPS) * (mood.scale ?? 1) * CLOSER;
    const reach = Number(((LENS * far) / Math.sqrt(DISTANCE ** 2 - far ** 2) / 2).toFixed(3));
    for (const [, size, quality] of sizes) {
      // Drawn twice as large and then reduced: smoother edges than the graphics card alone makes
      const canvas = document.createElement("canvas");
      const renderer = new OrganRenderer(canvas, { still: true, slowly: true });
      await renderer.prepared();
      renderer.setVisible(false);
      renderer.resize(size, size, Math.min(2, 1800 / size));
      renderer.show(model, mood);
      renderer.still();
      // Where the places are in the picture, as a share of its size
      for (const [key, { at, normal }] of Object.entries(spots)) {
        const { x, y, front } = renderer.place(at, normal);
        places[key] = { x: Number((x / size).toFixed(4)), y: Number((y / size).toFixed(4)), front: Number(front.toFixed(2)) };
      }
      const small = document.createElement("canvas");
      small.width = small.height = size;
      const pen = small.getContext("2d");
      pen.imageSmoothingQuality = "high";
      pen.drawImage(canvas, 0, 0, size, size);
      const blob = await new Promise((done) => small.toBlob(done, "image/webp", quality));
      renderer.destroy();
      let text = "";
      for (const byte of new Uint8Array(await blob.arrayBuffer())) text += String.fromCharCode(byte);
      pictures.push(btoa(text));
    }
    return { pictures, places, reach };
  }, { file: index[name].file, mood: moods[name], sizes: SIZES, spots: index[name].spots });
  for (const [key, place] of Object.entries(places)) Object.assign(index[name].spots[key], place);
  index[name].reach = reach;
  SIZES.forEach(([kind], i) => {
    const bytes = Buffer.from(pictures[i], "base64");
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 8);
    for (const old of readdirSync(target)) if (new RegExp(`^${name}-${kind}\\.[0-9a-f]{8}\\.webp$`).test(old)) rmSync(join(target, old));
    writeFileSync(join(target, `${name}-${kind}.${hash}.webp`), bytes);
    index[name][kind] = `${name}-${kind}.${hash}.webp`;
    console.log(`${name}-${kind}: ${Math.round(bytes.length / 1024)} kB`);
  });
}
await browser.close();
server.close();
writeFileSync(join(code, "models.json"), `${JSON.stringify(index, null, 2)}\n`);
