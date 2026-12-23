import { ArrowRightIcon, BedDoubleIcon, CarFrontIcon, FileCheckIcon, LanguagesIcon, PlaneIcon, UsersIcon } from "lucide-react";
import type { Metadata } from "next";
import { DoctorCard, HospitalCard, MoreLink, ReviewCard } from "@/components/site/cards";
import { FaqList } from "@/components/site/faq-list";
import { JourneyLine } from "@/components/site/journey-line";
import { JsonLd } from "@/components/site/json-ld";
import { PageIntro, Section, SectionHeading } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { SpecialtyIcon } from "@/components/site/specialty-icon";
import { Button } from "@/components/ui/button";
import { JourneyPlanner } from "@/features/compare/journey-planner";
import { capital, placeName, specialtyName, treatmentName } from "@/i18n/names";
import { fill } from "@/i18n/text";
import { estimateRange, percent } from "@/lib/format";
import {
  CURRENCIES, getAgency, getComparison, getCountries, getDoctors, getFaqs, getHospitals, getReviews, getSpecialties, getTreatments, getVisitor, specialtyIndex,
} from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary, getLocale } from "@/lib/server/request";
import { SITE_URL } from "@/lib/server/site";

export async function generateMetadata(): Promise<Metadata> {
  const { home } = await getDictionary();
  return pageMetadata("/", home.metaTitle, home.metaText);
}

const TRAVEL_ICONS: Record<string, typeof PlaneIcon> = {
  visa: FileCheckIcon, flight: PlaneIcon, pickup: CarFrontIcon, stay: BedDoubleIcon, companion: UsersIcon, interpreter: LanguagesIcon,
};
const FIRST_CHOICE = "total-knee-replacement";

export default async function HomePage() {
  const [dict, locale, visitor, agency, countries, treatments, specialties, hospitals, doctors, reviews, faqs] = await Promise.all([
    getDictionary(), getLocale(), getVisitor(), getAgency(), getCountries(), getTreatments(), getSpecialties(), getHospitals({ featured: true, size: 3 }),
    getDoctors({ featured: true, size: 4 }), getReviews({ size: 3 }), getFaqs(true),
  ]);
  const { home: t, catalogue, common, how } = dict;
  const place = placeName(common, visitor.country);
  const popular = treatments.items.filter((x) => x.popular).slice(0, 7);
  const first = treatments.items.find((x) => x.slug === FIRST_CHOICE) ?? treatments.items[0];
  const input = { treatment: first?.slug ?? "", ...visitor, companions: 1 };
  const [initial, ...comparisons] = await Promise.all([first ? getComparison(input) : null, ...popular.map((p) => getComparison({ treatment: p.slug, ...visitor, companions: 1 }))]);
  const index = specialtyIndex(specialties);

  return (
    <>
      {!agency.demo && <JsonLd data={{ "@type": "Organization", name: agency.name, url: SITE_URL, email: agency.email, telephone: agency.phone, address: agency.address }} />}
      {first ? (
        <JourneyPlanner
          key={visitor.country + visitor.currency}
          title={t.title}
          text={t.text}
          treatments={treatments.items.map((x) => ({ value: x.slug, label: treatmentName(catalogue, x.slug, x.name), hint: specialtyName(catalogue, x.specialtySlug, x.specialtyName), keywords: [x.name] }))}
          countries={countries.filter((c) => c.sourceMarket).map(({ code, currency }) => ({ code, currency }))}
          currencies={CURRENCIES}
          input={input}
          initial={initial}
        />
      ) : (
        <PageIntro title={t.title} text={t.ctaText}>
          <Button asChild size="lg" className="mt-8">
            <SiteLink href="/consultation">{common.actions.consultation}</SiteLink>
          </Button>
        </PageIntro>
      )}

      <div className="border-y border-line bg-mist">
        <h2 className="sr-only">{t.factsTitle}</h2>
        <ul className="page-width grid gap-8 py-10 md:grid-cols-3 md:gap-0 md:divide-x md:divide-line rtl:md:divide-x-reverse">
          {t.facts.map((fact) => (
            <li key={fact.title} className="md:px-8 md:first:ps-0 md:last:pe-0">
              <h3 className="font-semibold text-navy-950">{fact.title}</h3>
              <p className="mt-1 leading-6 text-slate">{fact.text}</p>
            </li>
          ))}
        </ul>
      </div>

      {popular.length > 0 && (
        <Section>
          <SectionHeading title={t.popularTitle} text={fill(t.popularText, { place })} />
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[46rem] border-collapse text-start">
              <thead>
                <tr className="border-b border-navy-900 text-sm text-slate">
                  <th scope="col" className="py-3 pe-4 text-start font-medium">{t.popularTreatment}</th>
                  <th scope="col" className="px-4 py-3 text-end font-medium">{capital(fill(t.popularHome, { place }))}</th>
                  <th scope="col" className="px-4 py-3 text-end font-medium">{t.popularIndia}</th>
                  <th scope="col" className="px-4 py-3 text-end font-medium">{t.popularDifference}</th>
                  <th scope="col" className="py-3 ps-4 text-end font-medium">{t.popularDays}</th>
                </tr>
              </thead>
              <tbody>
                {popular.map((treatment, i) => {
                  const c = comparisons[i];
                  return (
                    <tr key={treatment.slug} className="group relative border-b border-line transition-colors hover:bg-mist">
                      <th scope="row" className="py-4 pe-4 text-start font-medium">
                        <SiteLink
                          href={`/compare?treatment=${treatment.slug}&country=${visitor.country}&currency=${visitor.currency}`}
                          className="inline-flex items-center gap-2 text-navy-950 outline-none group-hover:text-teal-700 after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                        >
                          {treatmentName(catalogue, treatment.slug, treatment.name)}
                          <ArrowRightIcon className="size-4 opacity-0 transition-opacity group-hover:opacity-100 rtl:rotate-180" aria-hidden="true" />
                        </SiteLink>
                      </th>
                      <td className="px-4 py-4 text-end text-slate tabular-nums">{c?.home ? estimateRange(c.home.min, c.home.max, c.rate.currency, locale) : "–"}</td>
                      <td className="px-4 py-4 text-end font-medium tabular-nums">{c?.indiaTotal && c.travelEvidence ? estimateRange(c.indiaTotal.min, c.indiaTotal.max, c.rate.currency, locale) : "–"}</td>
                      <td className="px-4 py-4 text-end">
                        {c?.savings ? (
                          c.savings.likely ? (
                            <span className="rounded-md bg-green-50 px-2 py-1 text-sm font-semibold text-green-700">{fill(t.popularLess, { percent: percent(c.savings.typicalPercent, locale) })}</span>
                          ) : (
                            <span className="text-sm text-slate">{t.popularNoSaving}</span>
                          )
                        ) : (
                          "–"
                        )}
                      </td>
                      <td className="py-4 ps-4 text-end text-slate tabular-nums">
                        {treatment.indiaStayMinDays}–{treatment.indiaStayMaxDays}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-5 text-sm text-slate">{t.popularNote}</p>
        </Section>
      )}

      <Section tone="mist">
        <SectionHeading title={t.specialtiesTitle} text={t.specialtiesText} action={<MoreLink href="/treatments">{common.actions.showAll}</MoreLink>} />
        <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
          {specialties.map((s) => (
            <li key={s.slug} className="bg-white">
              <SiteLink href={`/treatments?specialty=${s.slug}`} className="group flex h-full flex-col gap-2.5 p-4 outline-none sm:flex-row sm:items-center sm:gap-4 sm:p-5 transition-colors hover:bg-teal-50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
                <SpecialtyIcon slug={s.slug} className="size-7 shrink-0 text-teal-600" />
                <span>
                  <span className="block leading-snug font-semibold text-navy-950">{specialtyName(catalogue, s.slug, s.name)}</span>
                  {s.treatmentCount > 0 && <span className="mt-0.5 block text-sm text-slate">{fill(common.units.treatments, { count: s.treatmentCount })}</span>}
                </span>
              </SiteLink>
            </li>
          ))}
        </ul>
      </Section>

      <Section>
        <SectionHeading title={t.howTitle} text={t.howText} action={<MoreLink href="/how-it-works">{common.nav.how}</MoreLink>} />
        <JourneyLine steps={how.steps.map((s) => ({ title: s.title, text: s.text, note: s.who }))} />
      </Section>

      {hospitals.items.length > 0 && (
        <Section tone="mist">
          <SectionHeading title={t.hospitalsTitle} text={t.hospitalsText} action={<MoreLink href="/hospitals">{common.actions.showAll}</MoreLink>} />
          <ul className="card-row gap-4 md:grid md:grid-cols-2 md:gap-6 lg:grid-cols-3">
            {hospitals.items.map((h) => (
              <li key={h.id}>
                <HospitalCard hospital={h} specialties={index} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {doctors.items.length > 0 && (
        <Section>
          <SectionHeading title={t.doctorsTitle} text={t.doctorsText} action={<MoreLink href="/doctors">{common.actions.showAll}</MoreLink>} />
          <ul className="card-row gap-4 md:grid md:grid-cols-2 md:gap-6 lg:grid-cols-4">
            {doctors.items.map((d) => (
              <li key={d.id}>
                <DoctorCard doctor={d} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section tone="mist">
        <div className="grid gap-14 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <h2 className="display text-3xl md:text-[2.5rem]">{t.travelTitle}</h2>
            <p className="mt-3 max-w-xl text-lg leading-7 text-slate">{t.travelText}</p>
            <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {t.travelItems.map(({ icon, title, text }) => {
                const Icon = TRAVEL_ICONS[icon];
                return (
                  <li key={icon} className="flex gap-4">
                    <Icon className="mt-0.5 size-6 shrink-0 text-teal-600" strokeWidth={1.6} aria-hidden="true" />
                    <div>
                      <h3 className="font-semibold text-navy-950">{title}</h3>
                      <p className="mt-0.5 leading-6 text-slate">{text}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="self-start rounded-2xl border border-line bg-white p-7 md:p-8">
            <h3 className="font-heading text-xl font-medium text-navy-950">{t.exampleTitle}</h3>
            <p className="mt-1 text-sm text-slate">{t.exampleLabel}</p>
            <ol className="relative mt-6 space-y-5">
              <span aria-hidden="true" className="absolute start-[0.3125rem] top-2 bottom-4 w-0.5 bg-teal-100" />
              {t.example.map((e) => (
                <li key={e.day} className="relative ps-8">
                  <span aria-hidden="true" className="absolute start-0 top-1.5 size-3 rounded-full border-2 border-teal-600 bg-white" />
                  <p className="text-sm font-semibold text-teal-700">{e.day}</p>
                  <p className="leading-6">{e.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Section>

      <Section>
        <SectionHeading title={t.whyTitle} />
        <div className="grid items-start gap-14 lg:grid-cols-[1.3fr_0.7fr]">
          <dl className="grid gap-x-12 gap-y-9 sm:grid-cols-2">
            {t.why.map((w) => (
              <div key={w.title} className="border-t-2 border-teal-600 pt-4">
                <dt className="text-lg font-semibold text-navy-950">{w.title}</dt>
                <dd className="mt-1.5 leading-7 text-slate">{w.text}</dd>
              </div>
            ))}
          </dl>
          <aside className="rounded-2xl bg-navy-950 p-8 text-white">
            <h3 className="font-heading text-2xl font-medium">{t.notTitle}</h3>
            <p className="mt-3 leading-7 text-white/80">{t.notText}</p>
          </aside>
        </div>
      </Section>

      {reviews.items.length > 0 && (
        <Section tone="mist">
          <SectionHeading title={t.storiesTitle} action={<MoreLink href="/success-stories">{common.actions.showAll}</MoreLink>} />
          <ul className="card-row gap-4 md:grid md:gap-6 lg:grid-cols-3">
            {reviews.items.map((r) => (
              <li key={r.id}>
                <ReviewCard review={r} ratingLabel={fill(dict.stories.rating, { rating: r.rating })} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section>
        <div className="grid gap-10 lg:grid-cols-[0.7fr_1.3fr]">
          <div>
            <h2 className="display text-3xl md:text-[2.5rem]">{t.faqTitle}</h2>
            {locale !== "en" && <p className="mt-3 text-slate">{common.englishOnly}</p>}
            <div className="mt-6">
              <MoreLink href="/faq">{t.faqMore}</MoreLink>
            </div>
          </div>
          <FaqList items={faqs} />
        </div>
      </Section>

      <Section tone="tint" className="md:py-20">
        <div className="flex flex-wrap items-center justify-between gap-8">
          <div className="max-w-2xl">
            <h2 className="display text-3xl md:text-[2.5rem]">{t.ctaTitle}</h2>
            <p className="mt-3 text-lg leading-7 text-navy-800">{t.ctaText}</p>
          </div>
          <Button asChild size="lg">
            <SiteLink href="/consultation">{common.actions.consultation}</SiteLink>
          </Button>
        </div>
      </Section>
    </>
  );
}
