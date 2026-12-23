import { LOCALE_COOKIE, type Locale } from "@/i18n/config";

const ONE_YEAR = 31_536_000;
const save = (name: string, value: string) => {
  document.cookie = `${name}=${value}; path=/; max-age=${ONE_YEAR}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
};

/** Choices of the visitor. They hold no personal data and are never used for tracking. */
export const saveLocale = (locale: Locale) => save(LOCALE_COOKIE, locale);
export function savePlace(country: string, currency: string) {
  save("cv_country", country);
  save("cv_currency", currency);
}
