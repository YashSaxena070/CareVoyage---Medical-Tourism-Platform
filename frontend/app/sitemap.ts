import type { MetadataRoute } from "next";
import { getDoctors, getHospitals, getTreatments } from "@/lib/server/catalogue";
import { languageAlternates } from "@/lib/server/metadata";
import { SITE_URL } from "@/lib/server/site";

export const dynamic = "force-dynamic";

const PAGES = [
  "/", "/treatments", "/compare", "/hospitals", "/doctors", "/how-it-works", "/about", "/success-stories", "/faq", "/contact", "/consultation", "/privacy", "/terms",
  "/medical-disclaimer",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [treatments, hospitals, doctors] = await Promise.all([getTreatments(), getHospitals({ size: 60 }), getDoctors({ size: 60 })]);
  const paths = [
    ...PAGES,
    ...treatments.items.map((t) => `/treatments/${t.slug}`),
    ...hospitals.items.map((h) => `/hospitals/${h.slug}`),
    ...doctors.items.map((d) => `/doctors/${d.slug}`),
  ];
  return paths.map((path) => ({
    url: SITE_URL + path,
    alternates: { languages: Object.fromEntries(Object.entries(languageAlternates(path)).map(([language, p]) => [language, SITE_URL + p])) },
  }));
}
