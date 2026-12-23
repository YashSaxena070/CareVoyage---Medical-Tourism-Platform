import type { Metadata } from "next";
import { LocalTime } from "@/components/local-time";
import { JsonLd } from "@/components/site/json-ld";
import { Monogram } from "@/components/site/monogram";
import { BulletList, Facts } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { CheckedNote, DemoTag, Tag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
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
  const zone = countries.find((c) => c.code === visitor.country)?.timeZone ?? "UTC";
  return (
    <>
      {!card.demo && <JsonLd data={{ "@type": "Physician", name: card.fullName, medicalSpecialty: card.specialties, worksFor: { "@type": "Hospital", name: card.hospitalName } }} />}
      <div className="border-b border-line bg-mist">
        <div className="page-width flex flex-wrap items-center gap-x-8 gap-y-6 py-12 md:py-16">
          <Monogram name={card.fullName} className="size-28 text-4xl" />
          <div>
            <h1 className="display text-4xl md:text-5xl">{card.fullName}</h1>
            <p lang="en" className="mt-3 text-lg text-slate">{card.headline}</p>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              {doctor.verifiedAt && <CheckedNote>{fill(common.verified.by, { date: date(doctor.verifiedAt, locale) })}</CheckedNote>}
              {card.demo && <DemoTag>{common.verified.demo}</DemoTag>}
            </div>
          </div>
        </div>
      </div>
      <div className="page-width grid gap-x-16 gap-y-14 py-14 md:py-20 lg:grid-cols-[1.7fr_1fr]">
        <div className="space-y-14">
          <section>
            <h2 className="display text-2xl">{t.about}</h2>
            <p lang="en" className="prose-text mt-4 whitespace-pre-line">{doctor.bio}</p>
          </section>
          <section>
            <h2 className="display mb-4 text-2xl">{t.qualifications}</h2>
            <div lang="en"><BulletList items={doctor.qualifications} /></div>
          </section>
          {doctor.treatments.length > 0 && (
            <section>
              <h2 className="display text-2xl">{t.treatments}</h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {doctor.treatments.map((x) => (
                  <li key={x.slug}>
                    <SiteLink href={`/treatments/${x.slug}`} className="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                      <Tag className="px-3 py-1.5 text-sm hover:bg-teal-50 hover:text-teal-800">{treatmentName(catalogue, x.slug, x.name)}</Tag>
                    </SiteLink>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-2xl border border-line p-6 md:p-7">
            <Facts
              items={[
                [t.worksAt, <SiteLink key="h" href={`/hospitals/${card.hospitalSlug}`} className="text-teal-700 underline-offset-4 hover:underline">{card.hospitalName}, {card.city}</SiteLink>],
                [common.nav.treatments, joined(card.specialties.map((s) => (index[s] ? specialtyName(catalogue, index[s], s) : s)), locale)],
                [t.language, joined(card.languages.map((l) => languageName(l, locale)), locale)],
                [t.registration, `${doctor.registrationCouncil}, ${doctor.registrationNumber}`],
                [t.fee, fill(t.feeText, { amount: estimate(inCurrency(card.consultationFeeInr, visitor.currency, rates), visitor.currency, locale), minutes: card.consultationMinutes })],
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
