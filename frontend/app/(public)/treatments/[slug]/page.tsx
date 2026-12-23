import { InfoIcon } from "lucide-react";
import type { Metadata } from "next";
import { MoreLink } from "@/components/site/cards";
import { JourneyLine } from "@/components/site/journey-line";
import { JsonLd } from "@/components/site/json-ld";
import { BulletList, Facts, PageIntro } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { DemoTag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
import { placeName, specialtyName, treatmentName } from "@/i18n/names";
import { dayRange, fill } from "@/i18n/text";
import { countryName, estimate, estimateRange } from "@/lib/format";
import { getAgency, getComparison, getRates, getTreatment, getVisitor, inCurrency } from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary, getLocale } from "@/lib/server/request";

export async function generateMetadata({ params }: PageProps<"/treatments/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const [treatment, { catalogue }] = await Promise.all([getTreatment(slug), getDictionary()]);
  return pageMetadata(`/treatments/${slug}`, treatmentName(catalogue, slug, treatment.card.name), treatment.card.summary);
}

export default async function TreatmentPage({ params }: PageProps<"/treatments/[slug]">) {
  const { slug } = await params;
  const [treatment, dict, locale, visitor, rates, agency] = await Promise.all([getTreatment(slug), getDictionary(), getLocale(), getVisitor(), getRates(), getAgency()]);
  const comparison = await getComparison({ treatment: slug, ...visitor, companions: 1 });
  const { treatments: t, catalogue, common, planner } = dict;
  const { card } = treatment;
  const name = treatmentName(catalogue, slug, card.name);
  const { currency } = visitor;
  const shown = (amount: number) => inCurrency(amount, currency, rates);
  const benchmarks = [...treatment.benchmarks].sort((a, b) => a.maxInr - b.maxInr);
  const highest = Math.max(...benchmarks.map((b) => b.maxInr), 1);

  return (
    <>
      {!agency.demo && <JsonLd data={{ "@type": "MedicalProcedure", name: card.name, description: card.summary }} />}
      <PageIntro title={name}>
        <p lang="en" className="mt-4 max-w-2xl text-lg leading-7 text-slate">{card.summary}</p>
        <p className="mt-5">
          <SiteLink href={`/treatments?specialty=${card.specialtySlug}`} className="font-medium text-teal-700 underline-offset-4 hover:underline">
            {specialtyName(catalogue, card.specialtySlug, card.specialtyName)}
          </SiteLink>
        </p>
      </PageIntro>
      <div className="page-width grid gap-x-16 gap-y-14 py-14 md:py-20 lg:grid-cols-[1.7fr_1fr]">
        <div className="min-w-0 space-y-16">
          {locale !== "en" && <p className="text-sm text-slate">{common.englishOnly}</p>}
          <p lang="en" className="prose-text text-lg whitespace-pre-line">{treatment.description}</p>

          {treatment.steps.length > 0 && (
            <section>
              <h2 className="display mb-8 text-2xl">{t.steps}</h2>
              <div lang="en">
                <JourneyLine steps={treatment.steps.map((s) => ({ title: s.title, text: s.detail }))} />
              </div>
            </section>
          )}

          <section className="grid gap-10 sm:grid-cols-2">
            <div>
              <h2 className="display mb-4 text-2xl">{t.included}</h2>
              <div lang="en"><BulletList items={treatment.included} /></div>
            </div>
            <div>
              <h2 className="display mb-4 text-2xl">{t.excluded}</h2>
              <div lang="en"><BulletList items={treatment.excluded} tone="minus" /></div>
            </div>
            {treatment.additionalExpenses.length > 0 && (
              <div className="sm:col-span-2">
                <h2 className="display mb-4 text-2xl">{t.extra}</h2>
                <div lang="en"><BulletList items={treatment.additionalExpenses} tone="minus" /></div>
              </div>
            )}
          </section>

          {benchmarks.length > 0 && (
            <section>
              <h2 className="display text-2xl">{t.costTitle}</h2>
              <p className="mt-2 text-slate">{t.costText}</p>
              <table className="mt-5 w-full border-collapse">
                <thead>
                  <tr className="border-b border-navy-900 text-sm text-slate">
                    <th scope="col" className="py-3 pe-4 text-start font-medium">{t.costCountry}</th>
                    <th scope="col" className="py-3 text-end font-medium">{t.costRange}</th>
                  </tr>
                </thead>
                <tbody>
                  {benchmarks.map((b) => (
                    <tr key={b.id} className="border-b border-line">
                      <th scope="row" className="w-1/3 py-3.5 pe-4 text-start font-medium">{countryName(b.countryCode, locale)}</th>
                      <td className="py-3.5">
                        <div className="flex items-center justify-end gap-4">
                          <span aria-hidden="true" className="relative hidden h-2 flex-1 rounded-full bg-mist sm:block">
                            <span
                              className="absolute inset-y-0 rounded-full"
                              style={{
                                insetInlineStart: `${(b.minInr / highest) * 100}%`,
                                width: `${((b.maxInr - b.minInr) / highest) * 100}%`,
                                background: b.countryCode === "IN" ? "var(--chart-1)" : "var(--chart-muted)",
                              }}
                            />
                          </span>
                          <span className="w-44 text-end tabular-nums">{estimateRange(shown(b.minInr), shown(b.maxInr), currency, locale)}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate">
                {common.price.marketEstimate}
                {benchmarks.some((b) => b.demo) && <DemoTag>{common.demo}</DemoTag>}
              </p>
            </section>
          )}

          <section>
            <h2 className="display text-2xl">{t.hospitalsTitle}</h2>
            {treatment.packages.length === 0 ? (
              <p className="mt-3 text-slate">{t.noHospitals}</p>
            ) : (
              <ul className="mt-5 divide-y divide-line border-y border-line">
                {treatment.packages.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 py-4">
                    <div>
                      <SiteLink href={`/hospitals/${p.hospitalSlug}`} className="font-semibold text-teal-700 underline-offset-4 hover:underline">{p.hospitalName}</SiteLink>
                      <p className="text-sm text-slate">
                        {p.hospitalCity} · {fill(dict.hospitals.packageStay, { days: p.stayDays })}
                      </p>
                    </div>
                    <div className="text-end">
                      <p className="font-medium tabular-nums">{estimateRange(shown(p.priceMinInr), shown(p.priceMaxInr), currency, locale)}</p>
                      <p className="text-sm text-slate">{common.price.sources[p.priceSource]}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="flex gap-4 rounded-xl bg-mist p-6">
            <InfoIcon className="mt-0.5 size-5 shrink-0 text-teal-700" aria-hidden="true" />
            <div>
              <h2 className="font-semibold">{t.medicalNote}</h2>
              <p lang="en" className="mt-1 leading-7 text-navy-800">{treatment.medicalDisclaimer}</p>
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-2xl border border-line p-6 md:p-7">
            <h2 className="text-lg font-semibold">{t.stayTitle}</h2>
            <Facts
              className="mt-3"
              items={[
                [t.procedure, <span key="p" lang="en">{card.procedureDuration}</span>],
                [t.hospitalStay, dayRange(common.units, treatment.hospitalStayMinDays, treatment.hospitalStayMaxDays)],
                [t.indiaStay, dayRange(common.units, card.indiaStayMinDays, card.indiaStayMaxDays)],
              ]}
            />
            {comparison?.indiaTotal && (
              <div className="mt-6">
                <p className="text-sm text-slate">{comparison.travelEvidence ? planner.total : planner.part}</p>
                <p className="mt-0.5 text-2xl font-semibold tabular-nums">{estimateRange(comparison.indiaTotal.min, comparison.indiaTotal.max, currency, locale)}</p>
                {!comparison.travelEvidence && <p className="mt-2 text-sm leading-6 text-slate">{planner.noTravel}</p>}
                {comparison.savings && (
                  <p className="mt-2 text-sm font-medium text-green-700">
                    {comparison.savings.likely ? fill(t.costLess, { amount: estimate(comparison.savings.typical, currency, locale), place: placeName(common, visitor.country) }) : <span className="text-slate">{planner.notLess}</span>}
                  </p>
                )}
                <p className="mt-3">
                  <MoreLink href={`/compare?treatment=${slug}&country=${visitor.country}&currency=${currency}`}>{t.costFull}</MoreLink>
                </p>
              </div>
            )}
            <Button asChild size="lg" className="mt-6 w-full">
              <SiteLink href={`/consultation?treatment=${slug}`}>{t.cta}</SiteLink>
            </Button>
          </div>
        </aside>
      </div>
    </>
  );
}
