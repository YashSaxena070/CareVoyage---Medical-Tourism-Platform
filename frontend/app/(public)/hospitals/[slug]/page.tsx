import type { Metadata } from "next";
import { PlaceMap } from "@/components/map/place-map";
import { DoctorCard, ReviewCard } from "@/components/site/cards";
import { HospitalPicture } from "@/components/site/hospital-art";
import { JsonLd } from "@/components/site/json-ld";
import { OrganPicture } from "@/components/site/decor";
import { BulletList, Facts, Section, SectionHeading } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { CheckedNote, DemoTag } from "@/components/site/tags";
import { Words } from "@/components/site/words";
import { Button } from "@/components/ui/button";
import { modelOf } from "@/features/organ/atlas";
import { soft, specialtyName, treatmentName } from "@/i18n/names";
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
      <div className="under-header px-2 sm:px-3">
        <div className="window">
          <HospitalPicture slug={slug} imageId={card.coverImageId} alt={card.coverImageId ? card.name : undefined} aside className="enter-near absolute! inset-0 -z-10 max-md:bottom-auto max-md:h-88 max-md:mask-[linear-gradient(#000_74%,transparent)]" />
          <div className="page-width flex min-h-[min(44rem,calc(100svh-5rem))] items-end px-3 pt-68 pb-3 sm:px-8 sm:pb-9 md:pt-40">
            <div className="glass-strong enter w-full max-w-xl rounded-[2rem] p-7 sm:p-10 xl:max-w-2xl">
              <p className="text-ink-800">
                {card.city}, {card.state}
              </p>
              <h1 className="display enter-words mt-2 text-4xl md:text-6xl">
                <Words text={card.name} />
              </h1>
              <p lang="en" className="mt-4 max-w-xl text-lg leading-7 text-ink-800">{card.summary}</p>
              <p className="mt-5 font-medium text-ink-950">{facts.join(" · ")}</p>
              <div className="mt-5 flex flex-wrap items-center gap-4">
                {card.verifiedAt && <CheckedNote>{fill(common.verified.by, { date: date(card.verifiedAt, locale) })}</CheckedNote>}
                {card.demo && <DemoTag>{common.verified.demo}</DemoTag>}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="page-width grid gap-x-14 gap-y-14 py-16 md:py-24 lg:grid-cols-[1.75fr_1fr]">
        <div className="min-w-0 space-y-20">
          <p lang="en" className="text-xl leading-8 whitespace-pre-line text-ink-900 md:text-2xl md:leading-9">{hospital.description}</p>

          <section>
            <h2 className="display text-3xl md:text-4xl">{t.specialties}</h2>
            <ul data-reveal="list" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {card.specialties.map((name) => (
                <li key={name}>
                  <SiteLink
                    href={`/treatments?specialty=${index[name] ?? ""}`}
                    data-tilt=""
                    className="sheet group relative flex h-full flex-col items-center gap-3 overflow-hidden rounded-3xl px-4 py-6 text-center font-medium text-ink-950 outline-none hover:shadow-float focus-visible:ring-3 focus-visible:ring-ring/60"
                  >
                    <span aria-hidden="true" className="spotlight" />
                    <OrganPicture model={modelOf(index[name] ?? "")} className="w-20 transition-transform duration-700 ease-out group-hover:scale-115 group-hover:-rotate-6" />
                    {index[name] ? soft(specialtyName(catalogue, index[name], name)) : name}
                  </SiteLink>
                </li>
              ))}
            </ul>
          </section>

          {hospital.packages.length > 0 && (
            <section>
              <h2 className="display text-3xl md:text-4xl">{t.packagesTitle}</h2>
              <p className="mt-3 text-lg text-slate">{common.price.hospitalRange}</p>
              <ul data-reveal="list" className="mt-6 space-y-3">
                {hospital.packages.map((p) => (
                  <li key={p.id}>
                    <div className="sheet relative flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 rounded-3xl px-6 py-5 transition-shadow duration-300 hover:shadow-float has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/60">
                      <div>
                        <SiteLink href={`/compare?treatment=${p.treatmentSlug}&hospital=${slug}`} className="text-lg font-medium text-ink-950 outline-none after:absolute after:inset-0">
                          {treatmentName(catalogue, p.treatmentSlug, p.treatmentName)}
                        </SiteLink>
                        <p className="mt-0.5 text-sm text-slate">
                          <span lang="en">{p.packageName}</span> · {fill(t.packageStay, { days: p.stayDays })}
                        </p>
                      </div>
                      <div className="sm:text-end">
                        <p className="text-lg font-medium text-ink-950 tabular-nums">{estimateRange(shown(p.priceMinInr), shown(p.priceMaxInr), visitor.currency, locale)}</p>
                        <p className="mt-0.5 text-sm text-slate">
                          {joined([common.price.sources[p.priceSource], p.lastVerifiedOn ? date(p.lastVerifiedOn, locale) : common.price.notChecked], locale)}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm leading-6 text-slate">{compare.hospitalsText}</p>
            </section>
          )}

          <section data-reveal="list" className="grid gap-3 sm:grid-cols-2">
            <div className="sheet rounded-[2rem] p-7 sm:p-8">
              <h2 className="display text-2xl">{t.accreditations}</h2>
              {hospital.accreditations.length === 0 ? (
                <p className="mt-4 leading-7 text-slate">{t.noAccreditations}</p>
              ) : (
                <ul className="mt-4 space-y-4">
                  {hospital.accreditations.map((a) => (
                    <li key={a.id}>
                      <p className="font-medium text-ink-950">{a.body}</p>
                      <p className="text-sm text-slate">{fill(t.certificate, { number: a.certificateNumber, date: date(a.validUntil, locale) })}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {hospital.facilities.length > 0 && (
              <div className="window p-7 sm:p-8">
                <h2 className="display mb-5 text-2xl">{t.facilities}</h2>
                <div lang="en"><BulletList items={hospital.facilities} /></div>
              </div>
            )}
          </section>

          {hospital.places.length > 0 && (
            <section>
              <h2 className="display text-3xl md:text-4xl">{common.map.title}</h2>
              <PlaceMap places={hospital.places} className="sheet mt-6 rounded-[2rem] p-7 sm:p-8" />
            </section>
          )}

          {gallery.length > 0 && (
            <ul className="grid gap-4 sm:grid-cols-2">
              {gallery.map((image) => (
                <li key={image.id}>
                  <HospitalPicture slug={slug} imageId={image.id} alt={image.caption ?? card.name} className="aspect-[4/3] rounded-[1.75rem]" />
                  {image.caption && <p lang="en" className="mt-2 text-sm text-slate">{image.caption}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="sheet rounded-[2rem] p-7 shadow-float">
            <p className="text-lg leading-7 text-ink-900">{t.ctaText}</p>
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
                  ? ([[t.website, <a key="w" href={hospital.website} rel="noopener noreferrer nofollow" target="_blank" className="text-brand-700 underline underline-offset-4">{hospital.website.replace(/^https?:\/\//, "")}</a>]] as [string, React.ReactNode][])
                  : []),
              ]}
            />
          </div>
          <div className="rounded-[2rem] bg-brand-100/80 p-7">
            <h2 className="mb-4 text-lg font-medium text-ink-950">{t.checkedTitle}</h2>
            <BulletList items={t.checked} />
          </div>
        </aside>
      </div>

      {hospital.doctors.length > 0 && (
        <Section tone="glass">
          <SectionHeading title={t.doctorsTitle} />
          <ul data-reveal="list" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
          <SectionHeading title={t.storiesTitle} />
          <ul data-reveal="list" className="grid gap-4 lg:grid-cols-3">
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
