import "server-only";
import type { Locale } from "./config";
import type { Dictionary } from "./en";

export type { Dictionary };

const LOADERS: Record<Locale, () => Promise<{ dictionary: Dictionary }>> = {
  en: () => import("./en"),
  fr: () => import("./fr"),
  de: () => import("./de"),
  ar: () => import("./ar"),
};

export const loadDictionary = async (locale: Locale) => (await LOADERS[locale]()).dictionary;
