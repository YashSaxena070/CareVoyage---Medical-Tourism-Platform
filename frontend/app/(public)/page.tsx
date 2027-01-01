import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { CallToAction } from "@/components/site/call-to-action";
import { DoctorCard, HospitalCard, MoreLink, ReviewCard } from "@/components/site/cards";
import { WordBand } from "@/components/site/decor";
import { FaqList } from "@/components/site/faq-list";
import { JourneyLine } from "@/components/site/journey-line";
import { JsonLd } from "@/components/site/json-ld";
import { Section, SectionHeading } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { Words } from "@/components/site/words";
import { JourneyPlanner } from "@/features/compare/journey-planner";
import { modelOf } from "@/features/organ/atlas";
import { fittingSentence } from "@/features/organ/fitting";
import { HeartStage } from "@/features/organ/heart-stage";
import { specialtyName, treatmentName } from "@/i18n/names";
import { fill } from "@/i18n/text";
import {
  CURRENCIES, getAgency, getComparison, getCountries, getDoctors, getFaqs, getHospitalCities, getHospitals, getReviews, getSpecialties, getTreatments, getVisitor, specialtyIndex,
} from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary, getLocale } from "@/lib/server/request";
import { SITE_URL } from "@/lib/server/site";
import { FactCards, Mission, PopularTable, Reasons, SpecialtyGrid, Travel } from "./home-parts";

export async function generateMetadata(): Promise<Metadata> {
  const { home } = await getDictionary();
  return pageMetadata("/", home.metaTitle, home.metaText);
}

const FIRST_CHOICE = "total-knee-replacement";

export default async function HomePage() {
  const [dict, locale, visitor, agency, countries, treatments, specialties, hospitals, doctors, reviews, faqs, cities, allHospitals, allDoctors] = await Promise.all([
    getDictionary(), getLocale(), getVisitor(), getAgency(), getCountries(), getTreatments(), getSpecialties(), getHospitals({ featured: true, size: 3 }),
    getDoctors({ featured: true, size: 4 }), getReviews({ size: 3 }), getFaqs(true), getHospitalCities(), getHospitals({ size: 1 }), getDoctors({ size: 1 }),
  ]);
  const { home: t, catalogue, common, how } = dict;
  const popular = treatments.items.filter((x) => x.popular).slice(0, 7);
  const first = treatments.items.find((x) => x.slug === FIRST_CHOICE) ?? treatments.items[0];
  const input = { treatment: first?.slug ?? "", ...visitor, companions: 1 };
  const [initial, ...comparisons] = await Promise.all([first ? getComparison(input) : null, ...popular.map((p) => getComparison({ treatment: p.slug, ...visitor, companions: 1 }))]);
  const index = specialtyIndex(specialties);
  const numbers = [
    { label: dict.hospitals.specialties, value: specialties.length },
    { label: common.nav.treatments, value: treatments.totalItems },
    { label: common.nav.hospitals, value: allHospitals.totalItems },
    { label: common.nav.doctors, value: allDoctors.totalItems },
  ].filter((n) => n.value > 0);

  return (
    <>
      {!agency.demo && <JsonLd data={{ "@type": "Organization", name: agency.name, url: SITE_URL, email: agency.email, telephone: agency.phone, address: agency.address }} />}
      <div className="under-header px-2 sm:px-3">
        <HeartStage>
          <h1 className="stage-headline display enter-words text-white!" style={fittingSentence(t.title)}>
            <Words text={t.title} />
          </h1>
          <p className="stage-lead enter">{t.text}</p>
          <div className="stage-actions enter" style={{ "--i": 2 } as CSSProperties}>
            {first && <a href="#costs" className="stage-button stage-button-white stage-button-large">{common.actions.compare}</a>}
            <SiteLink href="/consultation" className="stage-button stage-button-large">{common.actions.consultation}</SiteLink>
          </div>
        </HeartStage>
      </div>

      <SpecialtyGrid dict={dict} specialties={specialties} />
      <FactCards dict={dict} />
      <WordBand items={specialties.map((s) => ({ text: specialtyName(catalogue, s.slug, s.name), model: modelOf(s.slug) }))} />

      {first && (
        <Section id="costs" tone="glass">
          <JourneyPlanner
            key={visitor.country + visitor.currency}
            title={t.plannerTitle}
            text={t.plannerText}
            treatments={treatments.items.map((x) => ({ value: x.slug, label: treatmentName(catalogue, x.slug, x.name), hint: specialtyName(catalogue, x.specialtySlug, x.specialtyName), keywords: [x.name] }))}
            countries={countries.filter((c) => c.sourceMarket).map(({ code, currency }) => ({ code, currency }))}
            currencies={CURRENCIES}
            input={input}
            initial={initial}
          />
        </Section>
      )}

      {popular.length > 0 && <PopularTable dict={dict} locale={locale} visitor={visitor} popular={popular.map((treatment, i) => ({ treatment, comparison: comparisons[i] }))} />}
      <Mission dict={dict} numbers={numbers} cities={cities} demo={agency.demo} />
      <Travel dict={dict} />

      <Section>
        <div className="grid gap-x-16 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <SectionHeading title={t.howTitle} text={t.howText} action={<MoreLink href="/how-it-works">{common.nav.how}</MoreLink>} />
          </div>
          <JourneyLine steps={how.steps.map((s) => ({ title: s.title, text: s.text, note: s.who }))} />
        </div>
      </Section>

      {hospitals.items.length > 0 && (
        <Section className="pt-0! md:pt-0!">
          <SectionHeading title={t.hospitalsTitle} text={t.hospitalsText} action={<MoreLink href="/hospitals">{common.actions.showAll}</MoreLink>} />
          <ul data-reveal="list" className="card-row gap-4 md:grid md:grid-cols-2 md:gap-5 lg:grid-cols-3">
            {hospitals.items.map((h) => (
              <li key={h.id}>
                <HospitalCard hospital={h} specialties={index} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {doctors.items.length > 0 && (
        <Section tone="glass">
          <SectionHeading title={t.doctorsTitle} text={t.doctorsText} action={<MoreLink href="/doctors">{common.actions.showAll}</MoreLink>} />
          <ul data-reveal="list" className="card-row gap-4 md:grid md:grid-cols-2 lg:grid-cols-4">
            {doctors.items.map((d) => (
              <li key={d.id}>
                <DoctorCard doctor={d} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Reasons dict={dict} />

      {reviews.items.length > 0 && (
        <Section className="pt-0! md:pt-0!">
          <div className="grid gap-x-16 lg:grid-cols-[0.7fr_1.3fr]">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <SectionHeading title={t.storiesTitle} action={<MoreLink href="/success-stories">{common.actions.showAll}</MoreLink>} />
            </div>
            <ul className="pile">
              {reviews.items.map((r, i) => (
                <li key={r.id} style={{ "--i": i } as CSSProperties}>
                  <ReviewCard review={r} ratingLabel={fill(dict.stories.rating, { rating: r.rating })} large />
                </li>
              ))}
            </ul>
          </div>
        </Section>
      )}

      {faqs.length > 0 && (
        <Section className="pt-0! md:pt-0!">
          <div className="grid gap-x-16 lg:grid-cols-[0.7fr_1.3fr]">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <SectionHeading title={t.faqTitle} text={locale === "en" ? undefined : common.englishOnly} action={<MoreLink href="/faq">{t.faqMore}</MoreLink>} />
            </div>
            <div data-reveal="">
              <FaqList items={faqs} />
            </div>
          </div>
        </Section>
      )}

      <CallToAction title={t.ctaTitle} text={t.ctaText} href="/consultation" label={common.actions.consultation} />
    </>
  );
}
