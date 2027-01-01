import { ArrowLeftIcon, InfoIcon } from "lucide-react";
import type { Metadata } from "next";
import { MoreLink } from "@/components/site/cards";
import { Bubble } from "@/components/site/decor";
import { JourneyLine } from "@/components/site/journey-line";
import { JsonLd } from "@/components/site/json-ld";
import { BulletList, Facts } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { DemoTag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
import { TreatmentStage } from "@/features/organ/treatment-stage";
import { placeName, treatmentName } from "@/i18n/names";
import { dayRange, fill } from "@/i18n/text";
import { countryName, estimate, estimateRange } from "@/lib/format";
import { getAgency, getComparison, getRates, getTreatment, getVisitor, inCurrency } from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary, getLocale } from "@/lib/server/request";
import { getTreatmentStage } from "@/lib/server/stage";

export async function generateMetadata({ params }: PageProps<"/treatments/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const [treatment, { catalogue }] = await Promise.all([getTreatment(slug), getDictionary()]);
  return pageMetadata(`/treatments/${slug}`, treatmentName(catalogue, slug, treatment.card.name), treatment.card.summary);
}

export default async function TreatmentPage({ params }: PageProps<"/treatments/[slug]">) {
  const { slug } = await params;
  const [treatment, dict, locale, visitor, rates, agency] = await Promise.all([getTreatment(slug), getDictionary(), getLocale(), getVisitor(), getRates(), getAgency()]);
  const [comparison, stage] = await Promise.all([getComparison({ treatment: slug, ...visitor, companions: 1 }), getTreatmentStage(treatment.card)]);
  const { treatments: t, common, planner } = dict;
  const { card } = treatment;
  const { currency } = visitor;
  const shown = (amount: number) => inCurrency(amount, currency, rates);
  const benchmarks = [...treatment.benchmarks].sort((a, b) => a.maxInr - b.maxInr);
  const highest = Math.max(...benchmarks.map((b) => b.maxInr), 1);

  return (
    <>
      {!agency.demo && <JsonLd data={{ "@type": "MedicalProcedure", name: card.name, description: card.summary }} />}
      <div className="under-header px-2 sm:px-3">
        <TreatmentStage
          {...stage}
          above={
            <SiteLink href={`/treatments?specialty=${card.specialtySlug}`} className="enter mb-3 inline-flex items-center gap-1.5 self-start rounded-full py-0.5 text-white outline-none hover:underline hover:underline-offset-4 focus-visible:ring-3 focus-visible:ring-white/70">
              <ArrowLeftIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
              {stage.specialty.name}
            </SiteLink>
          }
        >
          <p lang="en" className="enter mt-4 max-w-md text-lg leading-7 text-white">{card.summary}</p>
          <div className="enter mt-6 flex flex-wrap gap-2.5">
            <SiteLink href={`/consultation?treatment=${slug}`} className="stage-button stage-button-white stage-button-large">{t.cta}</SiteLink>
            <SiteLink href={`/compare?treatment=${slug}&country=${visitor.country}&currency=${currency}`} className="stage-button stage-button-large">{common.actions.compare}</SiteLink>
          </div>
        </TreatmentStage>
      </div>
      <div className="page-width grid gap-x-14 gap-y-14 py-16 md:py-24 lg:grid-cols-[1.75fr_1fr]">
        <div className="min-w-0 space-y-20">
          <div>
            {locale !== "en" && <p className="mb-4 text-sm text-slate">{common.englishOnly}</p>}
            <p lang="en" className="text-xl leading-8 whitespace-pre-line text-ink-900 md:text-2xl md:leading-9">{treatment.description}</p>
          </div>

          {treatment.steps.length > 0 && (
            <section>
              <h2 className="display mb-8 text-3xl md:text-4xl">{t.steps}</h2>
              <div lang="en">
                <JourneyLine steps={treatment.steps.map((s) => ({ title: s.title, text: s.detail }))} />
              </div>
            </section>
          )}

          <section data-reveal="list" className="grid gap-3 sm:grid-cols-2">
            <div className="window p-7 sm:p-8">
              <h2 className="display mb-5 text-2xl">{t.included}</h2>
              <div lang="en"><BulletList items={treatment.included} /></div>
            </div>
            <div className="sheet rounded-[2rem] p-7 sm:p-8">
              <h2 className="display mb-5 text-2xl">{t.excluded}</h2>
              <div lang="en"><BulletList items={treatment.excluded} tone="minus" /></div>
            </div>
            {treatment.additionalExpenses.length > 0 && (
              <div className="sheet rounded-[2rem] p-7 sm:col-span-2 sm:p-8">
                <h2 className="display mb-5 text-2xl">{t.extra}</h2>
                <div lang="en" className="sm:[&>ul]:columns-2 sm:[&>ul]:gap-10 [&_li]:break-inside-avoid"><BulletList items={treatment.additionalExpenses} tone="minus" /></div>
              </div>
            )}
          </section>

          {benchmarks.length > 0 && (
            <section>
              <h2 className="display text-3xl md:text-4xl">{t.costTitle}</h2>
              <p className="mt-3 text-lg text-slate">{t.costText}</p>
              <div className="sheet mt-6 rounded-[2rem] px-6 py-3 sm:px-8">
                <table data-reveal="bars" className="w-full border-collapse">
                  <thead>
                    <tr className="text-sm text-slate">
                      <th scope="col" className="py-3 pe-4 text-start font-normal">{t.costCountry}</th>
                      <th scope="col" className="py-3 text-end font-normal">{t.costRange}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {benchmarks.map((b) => {
                      const india = b.countryCode === "IN";
                      return (
                        <tr key={b.id} className="border-t border-line">
                          <th scope="row" className={`w-1/3 py-4 pe-4 text-start font-medium ${india ? "text-brand-700" : "text-ink-950"}`}>{countryName(b.countryCode, locale)}</th>
                          <td className="py-4">
                            <div className="flex items-center justify-end gap-5">
                              <span aria-hidden="true" className="relative hidden h-3 flex-1 rounded-full bg-brand-50 sm:block">
                                <span
                                  className="bar absolute inset-y-0 rounded-full"
                                  style={{
                                    insetInlineStart: `${(b.minInr / highest) * 100}%`,
                                    width: `${((b.maxInr - b.minInr) / highest) * 100}%`,
                                    background: india ? "linear-gradient(90deg, var(--sky), var(--brand-600))" : "var(--chart-muted)",
                                  }}
                                />
                              </span>
                              <span className="w-44 text-end font-medium text-ink-950 tabular-nums">{estimateRange(shown(b.minInr), shown(b.maxInr), currency, locale)}</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="mt-4 flex flex-wrap items-center gap-3 text-sm text-slate">
                {common.price.marketEstimate}
                {benchmarks.some((b) => b.demo) && <DemoTag>{common.demo}</DemoTag>}
              </p>
            </section>
          )}

          <section>
            <h2 className="display text-3xl md:text-4xl">{t.hospitalsTitle}</h2>
            {treatment.packages.length === 0 ? (
              <p className="mt-3 text-slate">{t.noHospitals}</p>
            ) : (
              <ul data-reveal="list" className="mt-6 space-y-3">
                {treatment.packages.map((p) => (
                  <li key={p.id}>
                    <div className="sheet relative flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 rounded-3xl px-6 py-5 transition-shadow duration-300 hover:shadow-float has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/60">
                      <div>
                        <SiteLink href={`/hospitals/${p.hospitalSlug}`} className="text-lg font-medium text-ink-950 outline-none after:absolute after:inset-0">{p.hospitalName}</SiteLink>
                        <p className="mt-0.5 text-sm text-slate">
                          {p.hospitalCity} · {fill(dict.hospitals.packageStay, { days: p.stayDays })}
                        </p>
                      </div>
                      <div className="sm:text-end">
                        <p className="text-lg font-medium text-ink-950 tabular-nums">{estimateRange(shown(p.priceMinInr), shown(p.priceMaxInr), currency, locale)}</p>
                        <p className="mt-0.5 text-sm text-slate">{common.price.sources[p.priceSource]}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="flex flex-wrap gap-5 rounded-[2rem] bg-brand-100/80 p-7 sm:flex-nowrap sm:p-8">
            <Bubble><InfoIcon /></Bubble>
            <div>
              <h2 className="text-lg font-medium text-ink-950">{t.medicalNote}</h2>
              <p lang="en" className="mt-1.5 leading-7 text-ink-800">{treatment.medicalDisclaimer}</p>
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="sheet rounded-[2rem] p-7 shadow-float">
            <h2 className="text-xl font-medium tracking-tight text-ink-950">{t.stayTitle}</h2>
            <Facts
              className="mt-4"
              items={[
                [t.procedure, <span key="p" lang="en">{card.procedureDuration}</span>],
                [t.hospitalStay, dayRange(common.units, treatment.hospitalStayMinDays, treatment.hospitalStayMaxDays)],
                [t.indiaStay, dayRange(common.units, card.indiaStayMinDays, card.indiaStayMaxDays)],
              ]}
            />
            {comparison?.indiaTotal && (
              <div className="mt-6">
                <p className="text-sm text-slate">{comparison.travelEvidence ? planner.total : planner.part}</p>
                <p className="mt-1 text-3xl font-medium tracking-tight text-ink-950 tabular-nums">{estimateRange(comparison.indiaTotal.min, comparison.indiaTotal.max, currency, locale)}</p>
                {!comparison.travelEvidence && <p className="mt-2 text-sm leading-6 text-slate">{planner.noTravel}</p>}
                {comparison.savings && (
                  <p className="mt-2 text-sm font-medium text-green-700">
                    {comparison.savings.likely ? fill(t.costLess, { amount: estimate(comparison.savings.typical, currency, locale), place: placeName(common, visitor.country) }) : <span className="text-slate">{planner.notLess}</span>}
                  </p>
                )}
                <p className="mt-5">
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
