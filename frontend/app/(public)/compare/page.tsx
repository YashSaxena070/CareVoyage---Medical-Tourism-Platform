import type { Metadata } from "next";
import { Facts, PageIntro, Section } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { NoResults, one } from "@/components/site/results";
import { DemoTag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
import { CompareForm } from "@/features/compare/compare-form";
import { CostBars } from "@/features/compare/cost-bars";
import { ExplainComparison } from "@/features/compare/explain";
import { PART_COLORS, partsOf, typical, type Part } from "@/features/compare/parts";
import { MessagesProvider } from "@/i18n/client";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/en";
import { capital, placeName, rateSource, specialtyName, treatmentName } from "@/i18n/names";
import { fill } from "@/i18n/text";
import { countryName, date, estimate, estimateRange, money, percent } from "@/lib/format";
import { CURRENCIES, getComparison, getCountries, getTreatments, getVisitor } from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary, getLocale } from "@/lib/server/request";
import type { Comparison, PriceEvidence } from "@/types/api";

export async function generateMetadata(): Promise<Metadata> {
  const { compare: t } = await getDictionary();
  return pageMetadata("/compare", t.metaTitle, t.metaText);
}

export default async function ComparePage({ searchParams }: PageProps<"/compare">) {
  const [query, dict, locale, visitor, countries, treatments] = await Promise.all([searchParams, getDictionary(), getLocale(), getVisitor(), getCountries(), getTreatments()]);
  const { compare: t, catalogue, common } = dict;
  const code = one(query.country)?.toUpperCase();
  const place = countries.find((c) => c.code === code);
  const currency = one(query.currency)?.toUpperCase();
  const input = {
    treatment: treatments.items.find((x) => x.slug === one(query.treatment))?.slug ?? "",
    country: place?.code ?? visitor.country,
    currency: currency && CURRENCIES.includes(currency) ? currency : place && CURRENCIES.includes(place.currency) ? place.currency : visitor.currency,
    companions: Math.min(3, Math.max(0, Number.parseInt(one(query.companions) ?? "1", 10) || 0)),
    hospital: one(query.hospital) ?? "",
  };
  const comparison = input.treatment ? await getComparison(input) : null;
  const known = comparison?.hospitals.some((h) => h.hospitalSlug === input.hospital);
  const hospitals = [...new Map(comparison?.hospitals.map((h) => [h.hospitalSlug, { slug: h.hospitalSlug, name: h.hospitalName }])).values()];

  return (
    <MessagesProvider locale={locale} messages={{ compare: t }}>
      <PageIntro title={t.title} text={t.text} />
      <Section className="pt-4 md:pt-6">
        {treatments.items.length === 0 ? (
          <div className="pt-8">
            <NoResults />
          </div>
        ) : (
          <CompareForm
            values={{ ...input, companions: String(input.companions), hospital: known ? input.hospital : "" }}
            treatments={treatments.items.map((x) => ({ value: x.slug, label: treatmentName(catalogue, x.slug, x.name), hint: specialtyName(catalogue, x.specialtySlug, x.specialtyName), keywords: [x.name] }))}
            countries={countries.filter((c) => c.code !== "IN").map((c) => ({ code: c.code, currency: c.currency }))}
            currencies={CURRENCIES}
            hospitals={hospitals}
          >
            {comparison?.indiaTotal ? (
              <Result comparison={comparison} dict={dict} locale={locale} hospital={known ? input.hospital : ""} />
            ) : (
              <div className="mt-14 rounded-xl border border-dashed border-line px-6 py-16 text-center text-slate">
                <p>{comparison ? dict.planner.noIndia : t.choose}</p>
                {comparison && (
                  <Button asChild className="mt-6">
                    <SiteLink href={`/consultation?treatment=${input.treatment}`}>{common.actions.consultation}</SiteLink>
                  </Button>
                )}
              </div>
            )}
          </CompareForm>
        )}
      </Section>
    </MessagesProvider>
  );
}

function Result({ comparison: c, dict, locale, hospital }: { comparison: Comparison; dict: Dictionary; locale: Locale; hospital: string }) {
  const { compare: t, planner, common, catalogue } = dict;
  const country = countryName(c.country.code, locale);
  const place = placeName(common, c.country.code);
  const currency = c.rate.currency;
  const treatment = treatmentName(catalogue, c.treatmentSlug, c.treatmentName);
  const parts = partsOf(c);
  const total = c.indiaTotal!;
  // Without figures for the journey the total is not the price of everything, and no saving can be named
  const complete = c.travelEvidence !== null;
  const show = (value: number) => estimate(value, currency, locale);
  const detail = (part: Part) => {
    const text = t.details[part.code];
    return fill(text, { count: part.minCount ?? "", min: part.minCount ?? "", max: part.maxCount ?? "" });
  };
  const evidence = (label: string, e: PriceEvidence | null) =>
    e && (
      <div>
        <h3 className="mb-2 font-semibold">{label}</h3>
        <Facts
          items={[
            [common.price.source, e.sourceUrl ? <a key="s" href={e.sourceUrl} rel="noopener noreferrer" target="_blank" className="text-teal-700 underline underline-offset-4">{e.sourceName}</a> : (e.sourceName ?? "–")],
            [common.price.reliability, common.price.levels[e.reliability]],
            [common.price.checked, e.lastVerifiedOn ? date(e.lastVerifiedOn, locale) : common.price.notChecked],
          ]}
        />
        {e.demo && (
          <p className="mt-3">
            <DemoTag>{common.demo}</DemoTag>
          </p>
        )}
      </div>
    );

  return (
    <div className="mt-14 space-y-16">
      <section>
        <h2 className="display text-3xl">{fill(t.resultTitle, { treatment, country })}</h2>
        <p className="mt-3 max-w-3xl text-lg leading-8">
          {c.savings ? (
            <>
              {c.savings.likely ? fill(t.summaryLess, { percent: percent(c.savings.typicalPercent, locale), place }) : fill(t.summaryMore, { place })}{" "}
              {c.savings.likely && c.savings.low > 0 && fill(t.summaryRange, { low: show(c.savings.low), high: show(c.savings.high) })}
            </>
          ) : complete ? (
            fill(t.noHome, { place })
          ) : (
            t.noTravel
          )}
        </p>
        <div className="mt-8 rounded-2xl border border-line p-6 md:p-8">
          <CostBars home={c.home} homeLabel={capital(fill(t.atHome, { place }))} indiaLabel={complete ? t.inIndia : t.inIndiaPart} parts={parts} currency={currency} />
          <h3 className="mt-10 mb-1 text-lg font-semibold">{t.breakdown}</h3>
          <div className="relative overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-line text-sm text-slate">
                  <th scope="col" className="py-3 pe-4 text-start font-medium">{t.item}</th>
                  <th scope="col" className="px-3 py-3 text-end font-medium max-sm:hidden">{t.from}</th>
                  <th scope="col" className="px-3 py-3 text-end font-medium max-sm:hidden">{t.to}</th>
                  <th scope="col" className="py-3 ps-3 text-end font-medium">{t.typicalColumn}</th>
                </tr>
              </thead>
              <tbody>
                {parts.map((part) => (
                  <tr key={part.code} className="border-b border-line align-top">
                    <th scope="row" className="py-3.5 pe-4 text-start font-medium">
                      <span className="flex gap-3">
                        <span aria-hidden="true" className="mt-1.5 size-3 shrink-0 rounded-[3px]" style={{ background: PART_COLORS[part.code] }} />
                        <span>
                          {planner.lines[part.code]}
                          <span className="block text-sm font-normal text-slate">{detail(part)}</span>
                          <span className="block text-sm font-normal text-slate sm:hidden">{estimateRange(part.range.min, part.range.max, currency, locale)}</span>
                        </span>
                      </span>
                    </th>
                    <td className="px-3 py-3.5 text-end text-slate tabular-nums max-sm:hidden">{show(part.range.min)}</td>
                    <td className="px-3 py-3.5 text-end text-slate tabular-nums max-sm:hidden">{show(part.range.max)}</td>
                    <td className="py-3.5 ps-3 text-end font-medium tabular-nums">{show(typical(part.range))}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold">
                  <th scope="row" className="py-4 pe-4 text-start">{complete ? t.total : planner.part}</th>
                  <td className="px-3 py-4 text-end tabular-nums max-sm:hidden">{show(total.min)}</td>
                  <td className="px-3 py-4 text-end tabular-nums max-sm:hidden">{show(total.max)}</td>
                  <td className="py-4 ps-3 text-end text-lg tabular-nums">{show(typical(total))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-2 text-sm leading-6 text-slate">{t.notIncluded}</p>
        </div>
        <div className="mt-6 flex flex-wrap items-start gap-3">
          <Button asChild>
            <SiteLink href={`/consultation?treatment=${c.treatmentSlug}${hospital ? `&hospital=${hospital}` : ""}`}>{t.cta}</SiteLink>
          </Button>
          <ExplainComparison key={`${c.treatmentSlug}${c.country.code}${currency}${hospital}${c.travellers}`} treatment={c.treatmentSlug} country={c.country.code} currency={currency} hospital={hospital} companions={c.travellers - 1} />
        </div>
      </section>

      {c.hospitals.length > 0 && (
        <section>
          <h2 className="display text-2xl">{t.hospitalsTitle}</h2>
          <p className="mt-2 max-w-3xl leading-7 text-slate">{t.hospitalsText}</p>
          <div className="relative mt-6 overflow-x-auto">
            <table className="w-full min-w-[40rem] border-collapse">
              <thead>
                <tr className="border-b border-navy-900 text-sm text-slate">
                  <th scope="col" className="py-3 pe-4 text-start font-medium">{t.hospitalColumn}</th>
                  <th scope="col" className="px-3 py-3 text-end font-medium">{t.stayColumn}</th>
                  <th scope="col" className="px-3 py-3 text-end font-medium">{t.rangeColumn}</th>
                  <th scope="col" className="py-3 ps-3 text-end font-medium">{t.sourceColumn}</th>
                </tr>
              </thead>
              <tbody>
                {c.hospitals.map((h) => (
                  <tr key={h.hospitalSlug + h.packageName} className="border-b border-line">
                    <th scope="row" className="py-4 pe-4 text-start font-medium">
                      <SiteLink href={`/hospitals/${h.hospitalSlug}`} className="text-teal-700 underline-offset-4 hover:underline">
                        {h.hospitalName}
                      </SiteLink>
                      <span className="block text-sm font-normal text-slate">
                        {h.city}, {h.packageName}
                      </span>
                    </th>
                    <td className="px-3 py-4 text-end tabular-nums">{h.stayDays}</td>
                    <td className="px-3 py-4 text-end font-medium tabular-nums">{estimateRange(h.range.min, h.range.max, currency, locale)}</td>
                    <td className="py-4 ps-3 text-end text-sm text-slate">{common.price.sources[h.priceSource]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section>
        <h2 className="display text-2xl">{t.evidenceTitle}</h2>
        <div className="mt-6 grid gap-10 md:grid-cols-2 lg:grid-cols-3">
          {evidence(fill(t.evidenceHome, { place }), c.homeEvidence)}
          {evidence(t.evidenceIndia, c.indiaEvidence)}
          {evidence(t.evidenceTravel, c.travelEvidence)}
        </div>
        <div className="mt-8 max-w-3xl space-y-3 text-sm leading-6 text-slate">
          {currency !== "INR" && <p>{fill(t.rate, { currency, inr: money(Number((1 / c.rate.rate).toFixed(2)), "INR", locale), provider: rateSource(common, c.rate.provider), date: date(c.rate.fetchedAt, locale) })}</p>}
          <p>{t.notice}</p>
        </div>
      </section>
    </div>
  );
}
