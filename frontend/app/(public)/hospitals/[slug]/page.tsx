import type { Metadata } from "next";
import { DoctorCard, ReviewCard } from "@/components/site/cards";
import { HospitalPicture } from "@/components/site/hospital-art";
import { JsonLd } from "@/components/site/json-ld";
import { BulletList, Facts, Section } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { CheckedNote, DemoTag, Tag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
import { specialtyName, treatmentName } from "@/i18n/names";
import { fill } from "@/i18n/text";
import { date, estimateRange, joined, kilometres, languageName } from "@/lib/format";
import { getHospital, getRates, getReviews, getSpecialties, getVisitor, inCurrency, specialtyIndex } from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary, getLocale } from "@/lib/server/request";

export async function generateMetadata({ params }: PageProps<"/hospitals/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { card } = await getHospital(slug);
  return pageMetadata(`/hospitals/${slug}`, `${card.name}, ${card.city}`, card.summary);
}

export default async function HospitalPage({ params }: PageProps<"/hospitals/[slug]">) {
  const { slug } = await params;
  const [hospital, dict, locale, visitor, rates, specialties, reviews] = await Promise.all([
    getHospital(slug), getDictionary(), getLocale(), getVisitor(), getRates(), getSpecialties(), getReviews({ hospital: slug, size: 3 }),
  ]);
  const { hospitals: t, catalogue, common, stories, compare } = dict;
  const { card } = hospital;
  const index = specialtyIndex(specialties);
  const shown = (amount: number) => inCurrency(amount, visitor.currency, rates);
  const facts = [
    card.bedCount && fill(common.units.beds, { count: card.bedCount }),
    card.establishedYear && fill(common.units.since, { year: card.establishedYear }),
    fill(common.units.doctors, { count: card.doctorCount }),
  ].filter(Boolean);
  const gallery = hospital.images.filter((image) => image.id !== card.coverImageId);

  return (
    <>
      {!card.demo && (
        <JsonLd data={{ "@type": "Hospital", name: card.name, description: card.summary, address: hospital.address, url: hospital.website ?? undefined, medicalSpecialty: card.specialties }} />
      )}
      <div className="border-b border-line bg-mist">
        <div className="page-width grid items-center gap-10 py-12 md:py-16 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="text-slate">
              {card.city}, {card.state}
            </p>
            <h1 className="display mt-2 text-4xl md:text-5xl">{card.name}</h1>
            <p lang="en" className="mt-4 max-w-xl text-lg leading-7 text-slate">{card.summary}</p>
            <p className="mt-5 font-medium">{facts.join(" · ")}</p>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              {card.verifiedAt && <CheckedNote>{fill(common.verified.by, { date: date(card.verifiedAt, locale) })}</CheckedNote>}
              {card.demo && <DemoTag>{common.verified.demo}</DemoTag>}
            </div>
          </div>
          <HospitalPicture slug={slug} imageId={card.coverImageId} alt={card.coverImageId ? card.name : undefined} className="aspect-[16/10] rounded-2xl border border-line" />
        </div>
      </div>

      <div className="page-width grid gap-x-16 gap-y-14 py-14 md:py-20 lg:grid-cols-[1.7fr_1fr]">
        <div className="min-w-0 space-y-16">
          <p lang="en" className="prose-text text-lg whitespace-pre-line">{hospital.description}</p>

          <section>
            <h2 className="display text-2xl">{t.specialties}</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {card.specialties.map((name) => (
                <li key={name}>
                  <SiteLink href={`/treatments?specialty=${index[name] ?? ""}`} className="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                    <Tag className="px-3 py-1.5 text-sm hover:bg-teal-50 hover:text-teal-800">{index[name] ? specialtyName(catalogue, index[name], name) : name}</Tag>
                  </SiteLink>
                </li>
              ))}
            </ul>
          </section>

          {hospital.packages.length > 0 && (
            <section>
              <h2 className="display text-2xl">{t.packagesTitle}</h2>
              <p className="mt-2 text-slate">{common.price.hospitalRange}</p>
              <ul className="mt-5 divide-y divide-line border-y border-line">
                {hospital.packages.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 py-4">
                    <div>
                      <SiteLink href={`/compare?treatment=${p.treatmentSlug}&hospital=${slug}`} className="font-semibold text-teal-700 underline-offset-4 hover:underline">
                        {treatmentName(catalogue, p.treatmentSlug, p.treatmentName)}
                      </SiteLink>
                      <p className="text-sm text-slate">
                        <span lang="en">{p.packageName}</span> · {fill(t.packageStay, { days: p.stayDays })}
                      </p>
                    </div>
                    <div className="text-end">
                      <p className="font-medium tabular-nums">{estimateRange(shown(p.priceMinInr), shown(p.priceMaxInr), visitor.currency, locale)}</p>
                      <p className="text-sm text-slate">
                        {joined([common.price.sources[p.priceSource], p.lastVerifiedOn ? date(p.lastVerifiedOn, locale) : common.price.notChecked], locale)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-slate">{compare.hospitalsText}</p>
            </section>
          )}

          <section className="grid gap-10 sm:grid-cols-2">
            <div>
              <h2 className="display text-2xl">{t.accreditations}</h2>
              {hospital.accreditations.length === 0 ? (
                <p className="mt-4 leading-7 text-slate">{t.noAccreditations}</p>
              ) : (
                <ul className="mt-4 space-y-4">
                  {hospital.accreditations.map((a) => (
                    <li key={a.id}>
                      <p className="font-semibold">{a.body}</p>
                      <p className="text-sm text-slate">{fill(t.certificate, { number: a.certificateNumber, date: date(a.validUntil, locale) })}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {hospital.facilities.length > 0 && (
              <div>
                <h2 className="display mb-4 text-2xl">{t.facilities}</h2>
                <div lang="en"><BulletList items={hospital.facilities} /></div>
              </div>
            )}
          </section>

          {gallery.length > 0 && (
            <ul className="grid gap-4 sm:grid-cols-2">
              {gallery.map((image) => (
                <li key={image.id}>
                  <HospitalPicture slug={slug} imageId={image.id} alt={image.caption ?? card.name} className="aspect-[4/3] rounded-xl" />
                  {image.caption && <p lang="en" className="mt-2 text-sm text-slate">{image.caption}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-2xl border border-line p-6 md:p-7">
            <p className="leading-7 text-navy-800">{t.ctaText}</p>
            <Button asChild size="lg" className="mt-5 w-full">
              <SiteLink href={`/consultation?hospital=${slug}`}>{t.cta}</SiteLink>
            </Button>
            <Facts
              className="mt-6"
              items={[
                [t.location, hospital.address],
                ...(card.nearestAirport ? ([[t.nearestAirport, joined([card.nearestAirport, card.airportDistanceKm && kilometres(card.airportDistanceKm, locale)], locale)]] as [string, string][]) : []),
                [t.languages, joined(card.languages.map((l) => languageName(l, locale)), locale)],
                ...(hospital.website
                  ? ([[t.website, <a key="w" href={hospital.website} rel="noopener noreferrer nofollow" target="_blank" className="text-teal-700 underline underline-offset-4">{hospital.website.replace(/^https?:\/\//, "")}</a>]] as [string, React.ReactNode][])
                  : []),
              ]}
            />
          </div>
          <div className="rounded-2xl bg-green-50 p-6 md:p-7">
            <h2 className="mb-4 font-semibold">{t.checkedTitle}</h2>
            <BulletList items={t.checked} />
          </div>
        </aside>
      </div>

      {hospital.doctors.length > 0 && (
        <Section tone="mist">
          <h2 className="display mb-8 text-3xl">{t.doctorsTitle}</h2>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {hospital.doctors.map((d) => (
              <li key={d.id}>
                <DoctorCard doctor={d} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {reviews.items.length > 0 && (
        <Section>
          <h2 className="display mb-8 text-3xl">{t.storiesTitle}</h2>
          <ul className="grid gap-6 lg:grid-cols-3">
            {reviews.items.map((r) => (
              <li key={r.id}>
                <ReviewCard review={r} ratingLabel={fill(stories.rating, { rating: r.rating })} />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
