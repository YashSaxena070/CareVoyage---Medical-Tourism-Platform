import { describe, expect, it } from "vitest";
import { dictionary as ar } from "@/i18n/ar";
import { dictionary as de } from "@/i18n/de";
import { dictionary as en } from "@/i18n/en";
import { dictionary as fr } from "@/i18n/fr";

type Entries = Map<string, string>;

/** Turns a dictionary into "home.facts.0.title" → text. */
function flatten(value: unknown, path = "", into: Entries = new Map()): Entries {
  if (typeof value === "string") into.set(path, value);
  else for (const [key, child] of Object.entries(value as object)) flatten(child, path ? `${path}.${key}` : key, into);
  return into;
}

const placeholders = (text: string) => [...text.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();
const english = flatten(en);
const isCatalogue = (key: string) => key.startsWith("catalogue.");

describe.each([["fr", fr], ["de", de], ["ar", ar]])("%s", (_, dictionary) => {
  const texts = flatten(dictionary);

  it("has exactly the texts of the English original", () => {
    expect([...texts.keys()].filter((k) => !isCatalogue(k)).sort()).toEqual([...english.keys()].sort());
  });

  it("keeps every placeholder", () => {
    const different = [...english].filter(([key, text]) => placeholders(text).join() !== placeholders(texts.get(key) ?? "").join()).map(([key]) => key);
    expect(different).toEqual([]);
  });

  it("leaves no text empty", () => {
    expect([...texts].filter(([, text]) => !text.trim())).toEqual([]);
  });

  it("names all treatments and specialties", () => {
    expect(Object.keys(dictionary.catalogue.treatments)).toHaveLength(24);
    expect(Object.keys(dictionary.catalogue.specialties)).toHaveLength(12);
  });
});

it("translates Arabic texts into Arabic script", () => {
  const untranslated = [...flatten(ar)].filter(([key, text]) => {
    const words = text.replace(/\{\w+\}/g, "");
    return /[a-z]/i.test(words) && !/[\u0600-\u06ff]/.test(words) && !key.endsWith(".icon");
  });
  expect(untranslated).toEqual([]);
});
