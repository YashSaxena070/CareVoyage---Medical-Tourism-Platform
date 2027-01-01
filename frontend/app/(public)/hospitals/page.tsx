import type { Metadata } from "next";
import { HospitalCard } from "@/components/site/cards";
import { FilterBar } from "@/components/site/filter-bar";
import { NoResults, Pages, one, pageOf } from "@/components/site/results";
import { PageIntro, Section } from "@/components/site/section";
import { DiscoveryPanel } from "@/features/assistant/discovery-panel";
import { specialtyName, treatmentName } from "@/i18n/names";
import { getHospitalCities, getHospitals, getSpecialties, getTreatments, specialtyIndex } from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary, getLocale } from "@/lib/server/request";

export async function generateMetadata(): Promise<Metadata> {
  const { hospitals: t } = await getDictionary();
  return pageMetadata("/hospitals", t.metaTitle, t.metaText);
}

export default async function HospitalsPage({ searchParams }: PageProps<"/hospitals">) {
  const query = await searchParams;
  const filter = { q: one(query.q)?.slice(0, 80), city: one(query.city), specialty: one(query.specialty), treatment: one(query.treatment) };
  const page = pageOf(query.page);
  const [{ hospitals: t, treatments, catalogue, common, planner }, locale, cities, specialties, allTreatments, result] = await Promise.all([
    getDictionary(), getLocale(), getHospitalCities(), getSpecialties(), getTreatments(), getHospitals({ ...filter, page, size: 12 }),
  ]);
  const index = specialtyIndex(specialties);
  const byName = <T extends { label: string }>(a: T, b: T) => a.label.localeCompare(b.label, locale);
  const filtered = Object.values(filter).some(Boolean);
  const nothingYet = !filtered && result.totalItems === 0;

  return (
    <>
      <PageIntro title={t.title} text={t.text}>
        {!nothingYet && (
          <FilterBar
            search={{ label: t.searchLabel, placeholder: t.searchPlaceholder }}
            submit={common.search}
            selects={[
              { name: "city", label: t.city, all: t.allCities, options: cities.map((c) => ({ value: c, label: c })) },
              { name: "specialty", label: treatments.specialty, all: treatments.allSpecialties, options: specialties.map((s) => ({ value: s.slug, label: specialtyName(catalogue, s.slug, s.name) })).sort(byName) },
              { name: "treatment", label: planner.treatment, all: common.all, options: allTreatments.items.map((x) => ({ value: x.slug, label: treatmentName(catalogue, x.slug, x.name) })).sort(byName) },
            ]}
          />
        )}
      </PageIntro>
      <Section className="pt-10 md:pt-12">
        {!filtered && !nothingYet && page === 0 && <DiscoveryPanel specialties={index} />}
        {result.items.length === 0 ? (
          <NoResults reset={nothingYet ? undefined : "/hospitals"} />
        ) : (
          <ul data-reveal="list" className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {result.items.map((h) => (
              <li key={h.id}>
                <HospitalCard hospital={h} specialties={index} />
              </li>
            ))}
          </ul>
        )}
        <Pages page={result.page} total={result.totalPages} path="/hospitals" params={filter} />
      </Section>
    </>
  );
}
