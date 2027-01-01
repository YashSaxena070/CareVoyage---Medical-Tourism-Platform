import { ArrowUpRightIcon } from "lucide-react";
import type { Metadata } from "next";
import { LocalTime } from "@/components/local-time";
import { OrganPicture, Orbs } from "@/components/site/decor";
import { JsonLd } from "@/components/site/json-ld";
import { Monogram } from "@/components/site/monogram";
import { BulletList, Facts } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { CheckedNote, DemoTag } from "@/components/site/tags";
import { Words } from "@/components/site/words";
import { Button } from "@/components/ui/button";
import { modelOf } from "@/features/organ/atlas";
import { specialtyName, treatmentName } from "@/i18n/names";
import { fill } from "@/i18n/text";
import { date, estimate, joined, languageName } from "@/lib/format";
import { getCountries, getDoctor, getRates, getSpecialties, getVisitor, inCurrency, specialtyIndex } from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary, getLocale } from "@/lib/server/request";

export async function generateMetadata({ params }: PageProps<"/doctors/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { card } = await getDoctor(slug);
  return pageMetadata(`/doctors/${slug}`, card.fullName, `${card.headline}, ${card.hospitalName}, ${card.city}`);
}

export default async function DoctorPage({ params }: PageProps<"/doctors/[slug]">) {
  const { slug } = await params;
  const [doctor, { doctors: t, catalogue, common }, locale, visitor, rates, specialties, countries] = await Promise.all([
    getDoctor(slug), getDictionary(), getLocale(), getVisitor(), getRates(), getSpecialties(), getCountries(),
  ]);
  const { card } = doctor;
  const index = specialtyIndex(specialties);
  const fee = estimate(inCurrency(card.consultationFeeInr, visitor.currency, rates), visitor.currency, locale);
  const zone = countries.find((c) => c.code === visitor.country)?.timeZone ?? "UTC";
  return (
    <>
      {!card.demo && <JsonLd data={{ "@type": "Physician", name: card.fullName, medicalSpecialty: card.specialties, worksFor: { "@type": "Hospital", name: card.hospitalName } }} />}
      <div className="under-header px-2 sm:px-3">
        <div className="window">
          <Orbs />
          <div className="page-width relative grid items-center gap-x-10 gap-y-10 pt-32 pb-12 md:pt-40 md:pb-16 lg:grid-cols-[1.35fr_0.65fr]">
            <div>
              <Monogram name={card.fullName} className="enter-sharp size-28 text-4xl md:size-32 md:text-5xl" />
              <h1 className="display enter-words mt-7 text-[2.5rem] sm:text-6xl lg:text-[4.5rem]">
                <Words text={card.fullName} />
              </h1>
              <p lang="en" className="enter mt-4 text-xl text-ink-800">{card.headline}</p>
              <div className="enter mt-5 flex flex-wrap items-center gap-4">
                {doctor.verifiedAt && <CheckedNote>{fill(common.verified.by, { date: date(doctor.verifiedAt, locale) })}</CheckedNote>}
                {card.demo && <DemoTag>{common.verified.demo}</DemoTag>}
              </div>
            </div>
            <div className="relative">
              <OrganPicture model={modelOf(index[card.specialties[0]] ?? "", doctor.treatments[0]?.slug)} size="poster" className="enter-sharp mx-auto -mb-16 w-full max-w-72 lg:max-w-96" />
              <SiteLink
                href={`/consultation?doctor=${slug}`}
                className="violet enter group relative block overflow-hidden rounded-[1.75rem] p-6 text-white shadow-float outline-none transition-transform duration-500 ease-out hover:-translate-y-1 focus-visible:ring-4 focus-visible:ring-ring/60"
              >
                <span className="flex items-start justify-between gap-4 text-sm">
                  {t.fee}
                  <ArrowUpRightIcon className="size-5 transition-transform duration-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100" aria-hidden="true" />
                </span>
                <span className="mt-4 block text-3xl leading-tight font-medium tracking-tight">{card.nextAvailableAt ? <LocalTime value={card.nextAvailableAt} zone={zone} zoneClass="text-base font-normal tracking-normal whitespace-nowrap" /> : t.noTime}</span>
                <span className="mt-1.5 block text-sm">{fill(t.feeText, { amount: fee, minutes: card.consultationMinutes })}</span>
              </SiteLink>
            </div>
          </div>
        </div>
      </div>
      <div className="page-width grid gap-x-14 gap-y-14 py-16 md:py-24 lg:grid-cols-[1.75fr_1fr]">
        <div className="space-y-16">
          <section>
            <h2 className="display text-3xl md:text-4xl">{t.about}</h2>
            <p lang="en" className="mt-5 text-xl leading-8 whitespace-pre-line text-ink-900">{doctor.bio}</p>
          </section>
          <section data-reveal="" className="sheet rounded-[2rem] p-7 sm:p-9">
            <h2 className="display mb-5 text-2xl md:text-3xl">{t.qualifications}</h2>
            <div lang="en"><BulletList items={doctor.qualifications} /></div>
          </section>
          {doctor.treatments.length > 0 && (
            <section>
              <h2 className="display text-3xl md:text-4xl">{t.treatments}</h2>
              <ul data-reveal="list" className="mt-6 grid gap-3 sm:grid-cols-2">
                {doctor.treatments.map((x) => (
                  <li key={x.slug}>
                    <SiteLink href={`/treatments/${x.slug}`} className="sheet group flex h-full items-center gap-4 rounded-3xl p-3 pe-6 text-lg leading-snug font-medium text-ink-950 outline-none transition-shadow duration-300 hover:shadow-float focus-visible:ring-3 focus-visible:ring-ring/60">
                      <OrganPicture model={modelOf(index[card.specialties[0]] ?? "", x.slug)} size="icon" className="w-18 transition-transform duration-700 ease-out group-hover:scale-115 group-hover:-rotate-6" />
                      {treatmentName(catalogue, x.slug, x.name)}
                    </SiteLink>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="sheet rounded-[2rem] p-7 shadow-float">
            <Facts
              items={[
                [t.worksAt, <SiteLink key="h" href={`/hospitals/${card.hospitalSlug}`} className="text-brand-700 underline-offset-4 hover:underline">{card.hospitalName}, {card.city}</SiteLink>],
                [common.nav.treatments, joined(card.specialties.map((s) => (index[s] ? specialtyName(catalogue, index[s], s) : s)), locale)],
                [t.language, joined(card.languages.map((l) => languageName(l, locale)), locale)],
                [t.registration, `${doctor.registrationCouncil}, ${doctor.registrationNumber}`],
                [t.fee, fill(t.feeText, { amount: fee, minutes: card.consultationMinutes })],
                [t.next, card.nextAvailableAt ? <LocalTime key="n" value={card.nextAvailableAt} zone={zone} /> : t.noTime],
              ]}
            />
            <Button asChild size="lg" className="mt-6 h-auto min-h-12 w-full py-3 whitespace-normal">
              <SiteLink href={`/consultation?doctor=${slug}`}>{t.cta}</SiteLink>
            </Button>
          </div>
        </aside>
      </div>
    </>
  );
}
