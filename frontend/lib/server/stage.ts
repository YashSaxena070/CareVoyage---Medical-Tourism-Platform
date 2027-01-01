import "server-only";
import { cache } from "react";
import { modelOf, placeOf, type ModelName } from "@/features/organ/atlas";
import type { StageData, StagePlace, StageTreatment } from "@/features/organ/stage-types";
import type { Dictionary } from "@/i18n/en";
import { specialtyName, treatmentName } from "@/i18n/names";
import { dayRange } from "@/i18n/text";
import { estimateRange } from "@/lib/format";
import type { TreatmentCard } from "@/types/api";
import { getCountries, getDoctors, getRates, getSpecialties, getTreatments, getVisitor, inCurrency } from "./catalogue";
import { getDictionary, getLocale } from "./request";

/** The names and texts of the places on one model. */
export function placesOf(organs: Dictionary["organs"], model: ModelName): StagePlace[] {
  const texts = (organs.places as Record<string, Record<string, { title: string; text: string }>>)[model] ?? {};
  return Object.entries(texts).map(([key, { title, text }]) => ({ key, title, text }));
}

/** Puts a treatment from the catalogue on the stage. */
export async function stageTreatment(card: TreatmentCard): Promise<StageTreatment> {
  const [{ catalogue, common }, locale, { currency }, rates] = await Promise.all([getDictionary(), getLocale(), getVisitor(), getRates()]);
  const { slug, indiaMinInr: min, indiaMaxInr: max } = card;
  return {
    slug,
    name: treatmentName(catalogue, slug, card.name),
    summary: card.summary,
    price: min !== null && max !== null ? estimateRange(inCurrency(min, currency, rates), inCurrency(max, currency, rates), currency, locale) : null,
    stay: dayRange(common.units, card.indiaStayMinDays, card.indiaStayMaxDays),
    model: modelOf(card.specialtySlug, slug),
    place: placeOf(slug),
  };
}

/** One treatment with the places of its model and the doctors of its specialty. */
export async function getTreatmentStage(card: TreatmentCard) {
  const [stage, treatment, { catalogue, organs }] = await Promise.all([getStage(), stageTreatment(card), getDictionary()]);
  return {
    treatment,
    zone: stage.zone,
    places: placesOf(organs, treatment.model),
    specialty: { slug: card.specialtySlug, name: specialtyName(catalogue, card.specialtySlug, card.specialtyName) },
    doctors: stage.specialties.find((s) => s.slug === card.specialtySlug)?.doctors ?? [],
  };
}

/** Everything about all specialties, for the 3D stage above the list of treatments. */
export const getStage = cache(async (): Promise<StageData> => {
  const [{ catalogue, organs }, visitor, countries, specialties, treatments, doctors] = await Promise.all([
    getDictionary(), getVisitor(), getCountries(), getSpecialties(), getTreatments(), getDoctors({ size: 60 }),
  ]);
  const cards = await Promise.all(treatments.items.map(async (card) => ({ specialty: card.specialtySlug, card: await stageTreatment(card) })));
  const models = new Set(specialties.map((s) => modelOf(s.slug)).concat(cards.map((t) => t.card.model)));
  return {
    zone: countries.find((c) => c.code === visitor.country)?.timeZone ?? "UTC",
    places: Object.fromEntries([...models].map((model) => [model, placesOf(organs, model)])),
    specialties: specialties.map((s) => {
      const about = (organs.about as Record<string, string | undefined>)[s.slug];
      const name = specialtyName(catalogue, s.slug, s.name);
      return {
        slug: s.slug,
        name,
        short: (organs.short as Record<string, string | undefined>)[s.slug] ?? name,
        about: { text: about ?? s.description, english: !about },
        model: modelOf(s.slug),
        treatments: cards.filter((t) => t.specialty === s.slug).map((t) => t.card),
        doctors: doctors.items
          .filter((d) => d.specialties.includes(s.name))
          .sort((a, b) => (a.nextAvailableAt ?? "9").localeCompare(b.nextAvailableAt ?? "9"))
          .slice(0, 2)
          .map((d) => ({ slug: d.slug, name: d.fullName, headline: d.headline, hospital: `${d.hospitalName}, ${d.city}`, next: d.nextAvailableAt, demo: d.demo })),
      };
    }),
  };
});
