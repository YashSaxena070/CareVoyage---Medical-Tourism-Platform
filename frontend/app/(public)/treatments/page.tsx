import type { Metadata } from "next";
import { FilterBar } from "@/components/site/filter-bar";
import { NoResults, one } from "@/components/site/results";
import { PageIntro, Section } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { SpecialtyIcon } from "@/components/site/specialty-icon";
import { specialtyName, treatmentName } from "@/i18n/names";
import { dayRange } from "@/i18n/text";
import { estimateRange } from "@/lib/format";
import { getRates, getSpecialties, getTreatments, getVisitor, inCurrency } from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary, getLocale } from "@/lib/server/request";

export async function generateMetadata(): Promise<Metadata> {
  const { treatments: t } = await getDictionary();
  return pageMetadata("/treatments", t.metaTitle, t.metaText);
}

export default async function TreatmentsPage({ searchParams }: PageProps<"/treatments">) {
  const query = await searchParams;
  const q = one(query.q)?.slice(0, 80);
  const specialty = one(query.specialty);
  const [{ treatments: t, catalogue, common }, locale, visitor, rates, specialties, result] = await Promise.all([
    getDictionary(), getLocale(), getVisitor(), getRates(), getSpecialties(), getTreatments({ specialty }),
  ]);
  // Searching here also finds the translated names, which the backend does not know
  const words = q?.toLocaleLowerCase(locale);
  const found = result.items.filter((x) => !words || [x.name, x.summary, treatmentName(catalogue, x.slug, x.name), x.specialtyName, specialtyName(catalogue, x.specialtySlug, x.specialtyName)].some((s) => s.toLocaleLowerCase(locale).includes(words)));
  const groups = specialties.map((s) => ({ ...s, items: found.filter((x) => x.specialtySlug === s.slug) })).filter((g) => g.items.length > 0);
  const published = specialties.some((s) => s.treatmentCount > 0);

  return (
    <>
      <PageIntro title={t.title} text={t.text}>
        {published && (
          <FilterBar
            search={{ label: t.searchLabel, placeholder: t.searchPlaceholder }}
            submit={common.search}
            selects={[{ name: "specialty", label: t.specialty, all: t.allSpecialties, options: specialties.map((s) => ({ value: s.slug, label: specialtyName(catalogue, s.slug, s.name) })) }]}
          />
        )}
      </PageIntro>
      <Section className="space-y-14">
        {groups.length === 0 && <NoResults reset={published ? "/treatments" : undefined} />}
        <div className="space-y-16">
          {groups.map((group) => (
            <section key={group.slug} aria-labelledby={group.slug}>
              <div className="flex items-center gap-3">
                <SpecialtyIcon slug={group.slug} className="size-7 text-teal-600" />
                <h2 id={group.slug} className="display text-2xl">{specialtyName(catalogue, group.slug, group.name)}</h2>
              </div>
              <ul className="mt-5 divide-y divide-line border-y border-line">
                {group.items.map((x) => {
                  const range = x.indiaMinInr !== null && x.indiaMaxInr !== null ? [inCurrency(x.indiaMinInr, visitor.currency, rates), inCurrency(x.indiaMaxInr, visitor.currency, rates)] : null;
                  return (
                    <li key={x.slug} className="group relative grid gap-x-10 gap-y-3 py-6 transition-colors hover:bg-mist md:grid-cols-[1.6fr_0.8fr_0.9fr] md:px-4">
                      <div>
                        <h3 className="text-lg font-semibold">
                          <SiteLink href={`/treatments/${x.slug}`} className="text-navy-950 outline-none group-hover:text-teal-700 after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50">
                            {treatmentName(catalogue, x.slug, x.name)}
                          </SiteLink>
                        </h3>
                        <p lang="en" className="mt-1 max-w-prose leading-6 text-slate">{x.summary}</p>
                      </div>
                      <dl className="text-sm">
                        <dt className="text-slate">{t.stay}</dt>
                        <dd className="mt-0.5 font-medium">{dayRange(common.units, x.indiaStayMinDays, x.indiaStayMaxDays)}</dd>
                      </dl>
                      <dl className="text-sm">
                        <dt className="text-slate">{t.price}</dt>
                        <dd className="mt-0.5 font-medium tabular-nums">{range ? estimateRange(range[0], range[1], visitor.currency, locale) : "–"}</dd>
                      </dl>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
        {groups.length > 0 && <p className="text-sm text-slate">{common.price.marketEstimate}</p>}
      </Section>
    </>
  );
}
