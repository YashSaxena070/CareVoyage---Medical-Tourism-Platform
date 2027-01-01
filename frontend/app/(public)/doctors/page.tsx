import type { Metadata } from "next";
import { DoctorCard } from "@/components/site/cards";
import { FilterBar } from "@/components/site/filter-bar";
import { NoResults, Pages, one, pageOf } from "@/components/site/results";
import { PageIntro, Section } from "@/components/site/section";
import { specialtyName } from "@/i18n/names";
import { languageName } from "@/lib/format";
import { getDoctors, getSpecialties } from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary, getLocale } from "@/lib/server/request";

export async function generateMetadata(): Promise<Metadata> {
  const { doctors: t } = await getDictionary();
  return pageMetadata("/doctors", t.metaTitle, t.metaText);
}

const LANGUAGES = ["en", "ar", "de", "fr", "hi", "ta", "ml", "bn", "mr", "te"];

export default async function DoctorsPage({ searchParams }: PageProps<"/doctors">) {
  const query = await searchParams;
  const filter = { q: one(query.q)?.slice(0, 80), specialty: one(query.specialty), language: one(query.language) };
  const [{ doctors: t, treatments, catalogue, common }, locale, specialties, result] = await Promise.all([
    getDictionary(), getLocale(), getSpecialties(), getDoctors({ ...filter, page: pageOf(query.page), size: 12 }),
  ]);
  const nothingYet = !Object.values(filter).some(Boolean) && result.totalItems === 0;
  return (
    <>
      <PageIntro title={t.title} text={t.text}>
        {!nothingYet && (
          <FilterBar
            search={{ label: t.searchLabel, placeholder: t.searchPlaceholder }}
            submit={common.search}
            selects={[
              { name: "specialty", label: treatments.specialty, all: treatments.allSpecialties, options: specialties.map((s) => ({ value: s.slug, label: specialtyName(catalogue, s.slug, s.name) })) },
              { name: "language", label: t.language, all: t.allLanguages, options: LANGUAGES.map((l) => ({ value: l, label: languageName(l, locale) })) },
            ]}
          />
        )}
      </PageIntro>
      <Section className="pt-10 md:pt-12">
        {result.items.length === 0 ? (
          <NoResults reset={nothingYet ? undefined : "/doctors"} />
        ) : (
          <ul data-reveal="list" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {result.items.map((d) => (
              <li key={d.id}>
                <DoctorCard doctor={d} />
              </li>
            ))}
          </ul>
        )}
        <Pages page={result.page} total={result.totalPages} path="/doctors" params={filter} />
      </Section>
    </>
  );
}
