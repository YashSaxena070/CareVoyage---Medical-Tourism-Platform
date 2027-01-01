import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { MODELS, MOODS, modelOf, placeOf, type ModelName } from "@/features/organ/atlas";
import { fitting, fittingSentence } from "@/features/organ/fitting";
import { NORMAL_STEPS, POSITION_STEPS, unpack } from "@/features/organ/model";
import { CLOSER, DISTANCE, LENS } from "@/features/organ/renderer";
import { LOCALES } from "@/i18n/config";
import { soft } from "@/i18n/names";
import { DICTIONARIES } from "../render";

const FOLDER = join(process.cwd(), "public/organs");
const names = Object.keys(MODELS) as ModelName[];

describe.each(names)("the 3D model %s", (name) => {
  const { file, poster, thumb, icon, spots } = MODELS[name];

  const model = unpack(new Uint8Array(gunzipSync(readFileSync(join(FOLDER, file)))).buffer);
  const corners = model.positions.length / 3;

  it("can be drawn", () => {
    const largest = (list: Iterable<number>) => [...list].reduce((most, n) => Math.max(most, Math.abs(n)), 0);
    expect(corners).toBeGreaterThan(1000);
    expect(largest(model.positions)).toBeLessThanOrEqual(POSITION_STEPS);
    expect(largest(model.normals)).toBeLessThanOrEqual(NORMAL_STEPS);
    expect(largest(model.faces), "every face uses corners that exist").toBeLessThan(corners);
    expect(model.colors).toHaveLength(corners * 4);
    expect(model.solid).toBeLessThanOrEqual(model.faces.length);
  });

  it("catches the light where its surface does", () => {
    const { positions, normals, faces } = model;
    const outwards = new Float64Array(corners * 3);
    for (let f = 0; f < faces.length; f += 3) {
      const [a, b, c] = [faces[f]!, faces[f + 1]!, faces[f + 2]!];
      const side = (to: number) => [0, 1, 2].map((k) => positions[to * 3 + k]! - positions[a * 3 + k]!) as [number, number, number];
      const u = side(b), v = side(c);
      const across = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      for (const corner of [a, b, c]) across.forEach((n, k) => (outwards[corner * 3 + k]! += n));
    }
    let wrong = 0;
    for (let i = 0; i < corners; i++) {
      let x = normals[i * 2]! / NORMAL_STEPS, y = normals[i * 2 + 1]! / NORMAL_STEPS;
      const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
      const [p, q, r] = [outwards[i * 3]!, outwards[i * 3 + 1]!, outwards[i * 3 + 2]!];
      if (x * p + y * q + z * r < 0.5 * Math.hypot(x, y, z) * Math.hypot(p, q, r)) wrong++;
    }
    // Sharp edges and thin folds may differ
    expect(wrong / corners).toBeLessThan(0.04);
  });

  it("beats as one piece, with the thin vessels on the muscle", () => {
    const { positions, extras, size } = model;
    // Corners that lie close together, for example on a vessel and on the muscle below it
    const cell = 0.02, near = new Map<string, number[]>();
    for (let i = 0; i < corners; i++) {
      const key = [0, 1, 2].map((k) => Math.floor((positions[i * 3 + k]! * size) / POSITION_STEPS / cell)).join();
      const weights = near.get(key) ?? near.set(key, []).get(key)!;
      weights.push(extras[i * 4 + 1]! / 255);
    }
    const apart = [...near.values()].filter((weights) => weights.length > 1).map((weights) => Math.max(...weights) - Math.min(...weights));
    expect(apart.filter((difference) => difference > 0.2).length / apart.length).toBeLessThan(0.02);
    expect(extras.some((value, i) => i % 4 === 1 && value > 0), "only a model with a beat has parts that move").toBe(Boolean(MOODS[name].beat));
  });

  it("says how much room it needs when somebody turns it around", () => {
    const { positions, size } = model;
    let most = 0;
    for (let i = 0; i < corners; i++) {
      const wide = (Math.hypot(positions[i * 3]!, positions[i * 3 + 2]!) * size * (MOODS[name].scale ?? 1) * CLOSER) / POSITION_STEPS;
      // Seen from the front, a point on a circle is furthest to the side a little before it reaches the edge
      for (let turn = 0; turn <= 90; turn += 2) {
        const angle = (turn * Math.PI) / 180;
        most = Math.max(most, (LENS * wide * Math.sin(angle)) / (DISTANCE - wide * Math.cos(angle)) / 2);
      }
    }
    expect(MODELS[name].reach).toBeGreaterThan(most - 0.001);
    expect(MODELS[name].reach).toBeLessThan(most + 0.002);
  });

  it("has its pictures, its light and a text for every place in all languages", () => {
    for (const picture of [poster, thumb, icon]) expect(existsSync(join(FOLDER, picture)), picture).toBe(true);
    expect(MOODS[name]).toMatchObject({ warm: expect.stringMatching(/^#/), cool: expect.stringMatching(/^#/) });
    for (const locale of LOCALES) {
      const texts = (DICTIONARIES[locale].organs.places as Record<string, Record<string, unknown>>)[name] ?? {};
      expect(Object.keys(texts).sort(), locale).toEqual(Object.keys(spots).sort());
    }
  });
});

it("keeps no files that nothing shows", () => {
  const used = names.flatMap((name) => [MODELS[name].file, MODELS[name].poster, MODELS[name].thumb, MODELS[name].icon]);
  const styles = readFileSync(join(process.cwd(), "app/styles/stage.css"), "utf8");
  expect(readdirSync(FOLDER).filter((file) => !used.includes(file) && !styles.includes(file))).toEqual([]);
});

it("knows a model for every specialty and a place for every treatment of the catalogue", () => {
  // The English names are in the database
  const { specialties, treatments } = DICTIONARIES.de.catalogue;
  expect(Object.keys(specialties).filter((slug) => modelOf(slug) === "dna")).toEqual([]);
  const places = names.flatMap((name) => Object.keys(MODELS[name].spots));
  // Rhinoplasty is the only treatment without a place: the skin model has no nose
  expect(Object.keys(treatments).filter((slug) => !places.includes(placeOf(slug) ?? ""))).toEqual(["rhinoplasty"]);
  expect(modelOf("a-new-specialty"), "a specialty that is added later").toBe("dna");
});

it("gives long titles smaller letters", () => {
  expect(fitting("Cardiology")).toEqual({ "--fit": "1.00" });
  expect(fitting("Wirbelsäulenchirurgie")).toEqual({ "--fit": "0.67" });
  expect(fittingSentence("Short")).toEqual({ "--fit": "1.00" });
  expect(Number((fittingSentence("x".repeat(100)) as Record<string, string>)["--fit"])).toBeCloseTo(0.82);
});

it("marks where long German words may break and leaves other texts alone", () => {
  expect(soft("Kinderwunschbehandlung")).toBe("Kinderwunsch\u00adbehandlung");
  expect(soft("Organtransplantation")).toBe("Organ\u00adtrans\u00adplantation");
  expect(soft("Organ transplantation")).toBe("Organ transplantation");
  expect(soft("Orthopädie")).toBe("Orthopädie");
});
