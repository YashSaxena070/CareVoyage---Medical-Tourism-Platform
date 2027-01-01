import { ArrowUpRightIcon } from "lucide-react";
import type { Metadata } from "next";
import { OrganPicture } from "@/components/site/decor";
import { FilterBar } from "@/components/site/filter-bar";
import { NoResults, one } from "@/components/site/results";
import { PageIntro, Section } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { Words } from "@/components/site/words";
import { modelOf } from "@/features/organ/atlas";
import { fittingSentence } from "@/features/organ/fitting";
import { SpecialtyStage } from "@/features/organ/specialty-stage";
import { soft, specialtyName, treatmentName } from "@/i18n/names";
import { dayRange } from "@/i18n/text";
import { estimateRange } from "@/lib/format";
import { getRates, getSpecialties, getTreatments, getVisitor, inCurrency } from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary, getLocale } from "@/lib/server/request";
import { getStage } from "@/lib/server/stage";

export async function generateMetadata(): Promise<Metadata> {
  const { treatments: t } = await getDictionary();
  return pageMetadata("/treatments", t.metaTitle, t.metaText);
}

export default async function TreatmentsPage({ searchParams }: PageProps<"/treatments">) {
  const query = await searchParams;
  const q = one(query.q)?.slice(0, 80);
  const specialty = one(query.specialty);
  const [{ treatments: t, catalogue, common }, locale, visitor, rates, specialties, result, stage] = await Promise.all([
    getDictionary(), getLocale(), getVisitor(), getRates(), getSpecialties(), getTreatments({ specialty }), getStage(),
  ]);
  // Searching here also finds the translated names, which the backend does not know
  const words = q?.toLocaleLowerCase(locale);
  const found = result.items.filter((x) => !words || [x.name, x.summary, treatmentName(catalogue, x.slug, x.name), x.specialtyName, specialtyName(catalogue, x.specialtySlug, x.specialtyName)].some((s) => s.toLocaleLowerCase(locale).includes(words)));
  const groups = specialties.map((s) => ({ ...s, items: found.filter((x) => x.specialtySlug === s.slug) })).filter((g) => g.items.length > 0);
  const published = specialties.some((s) => s.treatmentCount > 0);
  const selected = stage.specialties.find((s) => s.slug === specialty)?.slug ?? null;

  return (
    <>
      {published ? (
        <div className="under-header px-2 sm:px-3">
          <SpecialtyStage
            data={stage}
            selected={selected}
            className="stage-short"
            intro={
              <>
                <h1 className="stage-headline display enter-words text-white!" style={fittingSentence(t.title)}>
                  <Words text={t.title} />
                </h1>
                <p className="stage-lead enter">{t.text}</p>
              </>
            }
          />
          <div className="page-width relative z-1 mt-3">
            <FilterBar
              className="mt-0"
              search={{ label: t.searchLabel, placeholder: t.searchPlaceholder }}
              submit={common.search}
              selects={[{ name: "specialty", label: t.specialty, all: t.allSpecialties, options: specialties.map((s) => ({ value: s.slug, label: specialtyName(catalogue, s.slug, s.name) })) }]}
            />
          </div>
        </div>
      ) : (
        <PageIntro title={t.title} text={t.text} />
      )}
      <Section>
        {groups.length === 0 && <NoResults reset={published ? "/treatments" : undefined} />}
        <div className="space-y-16 md:space-y-20">
          {groups.map((group) => (
            <section key={group.slug} aria-labelledby={group.slug} className="grid gap-x-12 gap-y-6 lg:grid-cols-[18rem_1fr]">
              <div className="flex items-center gap-4 lg:sticky lg:top-24 lg:block lg:self-start">
                <OrganPicture model={modelOf(group.slug)} className="w-20 shrink-0 lg:-ms-5 lg:w-48" />
                <h2 id={group.slug} className="display text-3xl lg:mt-3 lg:text-4xl">{soft(specialtyName(catalogue, group.slug, group.name))}</h2>
              </div>
              <ul data-reveal="list" className="space-y-3">
                {group.items.map((x) => {
                  const range = x.indiaMinInr !== null && x.indiaMaxInr !== null ? [inCurrency(x.indiaMinInr, visitor.currency, rates), inCurrency(x.indiaMaxInr, visitor.currency, rates)] : null;
                  return (
                    <li key={x.slug}>
                      <article className="sheet group relative grid gap-x-8 gap-y-4 rounded-[1.75rem] p-6 pe-20 transition-shadow duration-300 hover:shadow-float has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/60 sm:p-7 sm:pe-22 md:grid-cols-[1.7fr_1fr]">
                        <div>
                          <h3 className="text-xl leading-snug font-medium tracking-tight text-ink-950">
                            <SiteLink href={`/treatments/${x.slug}`} className="outline-none after:absolute after:inset-0">
                              {soft(treatmentName(catalogue, x.slug, x.name))}
                            </SiteLink>
                          </h3>
                          <p lang="en" className="mt-1.5 max-w-prose leading-6 text-slate">{x.summary}</p>
                        </div>
                        <dl className="flex flex-wrap gap-x-8 gap-y-3 text-sm md:block md:space-y-3">
                          <div>
                            <dt className="text-slate">{t.price}</dt>
                            <dd className="mt-0.5 text-lg leading-tight font-medium text-ink-950 tabular-nums">{range ? estimateRange(range[0], range[1], visitor.currency, locale) : "–"}</dd>
                          </div>
                          <div>
                            <dt className="text-slate">{t.stay}</dt>
                            <dd className="mt-0.5 font-medium text-ink-950">{dayRange(common.units, x.indiaStayMinDays, x.indiaStayMaxDays)}</dd>
                          </div>
                        </dl>
                        <span aria-hidden="true" className="absolute end-5 top-6 grid size-11 place-items-center rounded-full bg-brand-100 text-brand-800 transition-all duration-500 ease-out group-hover:rotate-45 group-hover:bg-brand-600 group-hover:text-white rtl:group-hover:-rotate-45">
                          <ArrowUpRightIcon className="size-5 rtl:-scale-x-100" />
                        </span>
                      </article>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
        {groups.length > 0 && <p className="mt-10 text-sm text-slate">{common.price.marketEstimate}</p>}
      </Section>
    </>
  );
}
