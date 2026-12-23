import "server-only";
import type { Metadata } from "next";
import { LOCALES, localePath } from "@/i18n/config";
import { getAgency } from "./catalogue";
import { getLocale } from "./request";

export const languageAlternates = (path: string) => ({ ...Object.fromEntries(LOCALES.map((l) => [l, localePath(l, path)])), "x-default": path });

/** Title, description and the addresses of the other languages. A demonstration website stays out of search engines. */
export async function pageMetadata(path: string, title: string, description: string): Promise<Metadata> {
  const [locale, agency] = await Promise.all([getLocale(), getAgency()]);
  const url = localePath(locale, path);
  return {
    title,
    description,
    alternates: { canonical: url, languages: languageAlternates(path) },
    openGraph: { type: "website", siteName: "CareVoyage", title, description, url, locale },
    robots: agency.demo ? { index: false, follow: false } : undefined,
  };
}
