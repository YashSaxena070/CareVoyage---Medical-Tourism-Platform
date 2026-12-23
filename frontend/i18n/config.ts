export const LOCALES = ["en", "fr", "de", "ar"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "cv_locale";
export const LOCALE_HEADER = "x-cv-locale";
export const PATH_HEADER = "x-cv-path";

/** Every language is written in its own words, so that people find theirs. */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", fr: "Français", de: "Deutsch", ar: "العربية" };

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale);
export const directionOf = (locale: Locale): "ltr" | "rtl" => (locale === "ar" ? "rtl" : "ltr");

/** English pages have no prefix, "/treatments" in French is "/fr/treatments". */
export function localePath(locale: Locale, path: string) {
  if (locale === DEFAULT_LOCALE || !path.startsWith("/")) return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** Splits "/fr/treatments" into the language and the path without it. */
export function splitPath(pathname: string): { locale: Locale | null; path: string } {
  const [, first, ...rest] = pathname.split("/");
  return isLocale(first) ? { locale: first, path: `/${rest.join("/")}` } : { locale: null, path: pathname };
}

/** The best supported language of an Accept-Language header. Search engines send none and get English. */
export function matchLocale(header: string | null): Locale {
  const wanted = (header ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...options] = part.trim().split(";");
      const weight = options.map((o) => /^\s*q=([\d.]+)/.exec(o)?.[1]).find(Boolean);
      return { language: tag.slice(0, 2).toLowerCase(), weight: weight ? Number(weight) : 1 };
    })
    .sort((a, b) => b.weight - a.weight);
  return wanted.map((w) => w.language).find(isLocale) ?? DEFAULT_LOCALE;
}
