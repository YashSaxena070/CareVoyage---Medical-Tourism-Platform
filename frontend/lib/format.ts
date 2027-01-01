import type { Locale } from "@/i18n/config";
import { INDIA } from "@/lib/time";

/** Dates read "23 Dec 2026" in English, which nobody can mistake. Arabic uses the digits known from bank statements. */
const TAGS: Record<Locale, string> = { en: "en-GB", fr: "fr-FR", de: "de-DE", ar: "ar-u-nu-latn" };

const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>();
function numbers(tag: string, options: Intl.NumberFormatOptions) {
  const key = `n${tag}${JSON.stringify(options)}`;
  if (!cache.has(key)) cache.set(key, new Intl.NumberFormat(tag, options));
  return cache.get(key) as Intl.NumberFormat;
}
function dates(tag: string, options: Intl.DateTimeFormatOptions) {
  const key = `d${tag}${JSON.stringify(options)}`;
  if (!cache.has(key)) cache.set(key, new Intl.DateTimeFormat(tag, options));
  return cache.get(key) as Intl.DateTimeFormat;
}
/** Browsers and Node.js do not always agree on the kind of space they use, and React compares both results. */
const steady = (text: string) => text.replace(/[\u202f\u2009]/g, "\u00a0");

/**
 * Inside Arabic text "3,020 US$" stays in one piece that reads from left to right. Otherwise it would turn into "$US".
 * The Saudi riyal is written without its last dot, which would look like the end of a sentence.
 */
function isolated(text: string, locale: Locale) {
  if (locale !== "ar") return text;
  return /[A-Z]/.test(text) ? `\u2066${text.replace(/[\u200e\u200f\u061c]/g, "")}\u2069` : text.replace(/\.(?=[\u200e\u200f\u061c]*$)/, "");
}

const moneyTag = (currency: string, locale: Locale) => (locale !== "en" ? TAGS[locale] : currency === "INR" ? "en-IN" : "en-US");

/** An exact amount. Cents are shown only when there are any. */
export function money(amount: number, currency: string, locale: Locale = "en") {
  const digits = Number.isInteger(amount) ? 0 : 2;
  return isolated(steady(numbers(moneyTag(currency, locale), { style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount)), locale);
}

export const inr = (amount: number) => money(amount, "INR");
/** For the axis of a chart: "₹150K". */
export const shortInr = (amount: number) => steady(numbers("en-US", { style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1 }).format(amount));
/** The stored rate says how much of the currency one rupee buys. People read it the other way round. */
export const rateText = (currency: string, rate: number, locale: Locale = "en") => `${money(1, currency, locale)} = ${money(Number((1 / rate).toFixed(2)), "INR", locale)}`;

/** A market estimate, rounded to three digits so that it does not look more exact than it is. */
export function estimate(amount: number, currency: string, locale: Locale = "en") {
  return isolated(steady(numbers(moneyTag(currency, locale), { style: "currency", currency, maximumSignificantDigits: 3, maximumFractionDigits: 0, roundingPriority: "lessPrecision" }).format(amount)), locale);
}

export function estimateRange(min: number, max: number, currency: string, locale: Locale = "en") {
  const [from, to] = [estimate(min, currency, locale), estimate(max, currency, locale)];
  return from === to ? from : `${from} – ${to}`;
}

export const number = (value: number, locale: Locale = "en", digits = 0) => steady(numbers(TAGS[locale], { maximumFractionDigits: digits }).format(value));
/** "5 days" with the right plural in every language. */
export const days = (count: number, locale: Locale = "en") => steady(numbers(TAGS[locale], { style: "unit", unit: "day", unitDisplay: "long" }).format(count));
export const kilometres = (count: number, locale: Locale = "en") => steady(numbers(TAGS[locale], { style: "unit", unit: "kilometer", unitDisplay: "short", maximumFractionDigits: 1 }).format(count));
export const percent = (value: number, locale: Locale = "en") => steady(numbers(TAGS[locale], { style: "percent", maximumFractionDigits: 0 }).format(value / 100));

/** "2026-12-23" is a calendar day without a time zone and must not move. */
const isDay = (value: string) => value.length === 10;

// A visitor's time zone is not known on the server. With the one of India, server and browser write the same day.
export function date(value: string, locale: Locale = "en", timeZone = INDIA) {
  return steady(dates(TAGS[locale], { day: "numeric", month: "short", year: "numeric", timeZone: isDay(value) ? "UTC" : timeZone }).format(new Date(value)));
}

/** "26 Dec": for days that are close. */
export const shortDate = (value: string, locale: Locale = "en", timeZone = INDIA) => steady(dates(TAGS[locale], { day: "numeric", month: "short", timeZone }).format(new Date(value)));

export function longDate(value: string, locale: Locale = "en", timeZone = INDIA) {
  return steady(dates(TAGS[locale], { weekday: "long", day: "numeric", month: "long", timeZone: isDay(value) ? "UTC" : timeZone }).format(new Date(value)));
}

export const time = (value: string, locale: Locale = "en", timeZone = INDIA) =>
  steady(dates(TAGS[locale], { hour: "2-digit", minute: "2-digit", timeZone }).format(new Date(value)));

export function dateTime(value: string, locale: Locale = "en", timeZone = INDIA) {
  return steady(
    dates(TAGS[locale], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone }).format(new Date(value)),
  );
}

/** "December 2026" and the days above a calendar page. Both take a day like "2026-12-23". */
export const longMonth = (day: string, locale: Locale = "en") => steady(dates(TAGS[locale], { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(day)));
export const weekday = (day: string, locale: Locale = "en", width: "long" | "narrow" = "long") => dates(TAGS[locale], { weekday: width, timeZone: "UTC" }).format(new Date(day));
export const month = (value: string, locale: Locale = "en") => steady(dates(TAGS[locale], { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value)));

/** "GMT+1" for the given place and moment. Some browsers write "GMT+0" where others write "GMT". */
export function zoneName(timeZone: string, locale: Locale = "en", at = new Date()) {
  const name = dates(TAGS[locale], { timeZone, timeZoneName: "shortOffset" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value;
  return name?.replace(/[+\u2212-]0$/, "") ?? timeZone;
}

/** "in 3 days", "2 hours ago". */
export function relative(value: string, locale: Locale = "en", now = Date.now()) {
  const minutes = (new Date(value).getTime() - now) / 60_000;
  const size = Math.abs(minutes);
  const [amount, unit]: [number, Intl.RelativeTimeFormatUnit] =
    size < 60 ? [minutes, "minute"] : size < 1440 ? [minutes / 60, "hour"] : size < 43_200 ? [minutes / 1440, "day"] : [minutes / 43_200, "month"];
  return new Intl.RelativeTimeFormat(TAGS[locale], { numeric: "auto" }).format(Math.round(amount), unit);
}

const names = new Map<string, Intl.DisplayNames>();
function displayName(type: "region" | "language" | "currency", code: string, locale: Locale) {
  const key = type + locale;
  if (!names.has(key)) names.set(key, new Intl.DisplayNames([TAGS[locale]], { type }));
  try {
    return names.get(key)!.of(code) ?? code;
  } catch {
    return code;
  }
}
export const countryName = (code: string, locale: Locale = "en") => displayName("region", code, locale);
export const currencyName = (code: string, locale: Locale = "en") => displayName("currency", code, locale);
export function languageName(code: string, locale: Locale = "en") {
  const name = displayName("language", code, locale);
  return name.charAt(0).toLocaleUpperCase(TAGS[locale]) + name.slice(1);
}

export function fileSize(bytes: number) {
  // Number and unit stay in this order in Arabic texts too
  return `\u2066${bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`}\u2069`;
}

/** Several words in one line. Arabic has a comma of its own. */
export const joined = (parts: (string | number | false | null | undefined)[], locale: Locale = "en") => parts.filter(Boolean).join(locale === "ar" ? "، " : ", ");

/** "AWAITING_CONSENT" becomes "Awaiting consent". Only a fallback for codes without a text of their own. */
export function words(code: string) {
  const text = code.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const initials = (name: string) =>
  name
    .replace(/^(Dr|Prof)\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .filter((_, i, all) => i === 0 || i === all.length - 1)
    .join("")
    .toUpperCase();
