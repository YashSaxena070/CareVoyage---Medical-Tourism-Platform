"use client";

import { ArrowRightIcon, StarIcon } from "lucide-react";
import { useLocale, useMessages } from "@/i18n/client";
import { specialtyName, treatmentName } from "@/i18n/names";
import { fill } from "@/i18n/text";
import { countryName, date, joined, languageName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DoctorCard as Doctor, HospitalCard as Hospital, ReviewView } from "@/types/api";
import { HospitalPicture } from "./hospital-art";
import { Monogram } from "./monogram";
import { SiteLink } from "./site-link";
import { CheckedNote, DemoTag, Tag } from "./tags";

const CARD =
  "group relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white transition-shadow duration-200 hover:shadow-[0_18px_40px_-24px_rgba(11,31,51,0.45)] has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50";
/** Makes the whole card clickable while screen readers hear only the name. */
const COVER = "outline-none after:absolute after:inset-0";

/** English specialty names come with the hospital. The slug is found through the list the page already has. */
export type SpecialtyIndex = Record<string, string>;

export function useSpecialtyLabel(index: SpecialtyIndex) {
  const catalogue = useMessages("catalogue");
  return (name: string) => (index[name] ? specialtyName(catalogue, index[name], name) : name);
}

export function HospitalCard({ hospital, specialties }: { hospital: Hospital; specialties: SpecialtyIndex }) {
  const t = useMessages("common");
  const locale = useLocale();
  const label = useSpecialtyLabel(specialties);
  const facts = [
    hospital.bedCount && fill(t.units.beds, { count: hospital.bedCount }),
    hospital.establishedYear && fill(t.units.since, { year: hospital.establishedYear }),
    hospital.airportDistanceKm && fill(t.units.airport, { km: hospital.airportDistanceKm }),
  ].filter(Boolean);
  return (
    <article className={CARD}>
      <HospitalPicture slug={hospital.slug} imageId={hospital.coverImageId} className="aspect-[16/9]" />
      <div className="flex flex-1 flex-col p-6">
        <p className="text-sm text-slate">
          {hospital.city}, {hospital.state}
        </p>
        <h3 className="mt-1 font-heading text-xl leading-snug font-medium text-navy-950">
          <SiteLink href={`/hospitals/${hospital.slug}`} className={COVER}>
            {hospital.name}
          </SiteLink>
        </h3>
        <p lang="en" className="mt-2 text-sm leading-6 text-slate">{hospital.summary}</p>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {hospital.specialties.slice(0, 3).map((s) => (
            <Tag key={s}>{label(s)}</Tag>
          ))}
          {hospital.specialties.length > 3 && <Tag>+{hospital.specialties.length - 3}</Tag>}
        </div>
        <p className="mt-4 text-sm text-slate">{facts.join(" · ")}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-5">
          {hospital.verifiedAt && <CheckedNote>{fill(t.verified.by, { date: date(hospital.verifiedAt, locale) })}</CheckedNote>}
          {hospital.demo && <DemoTag>{t.verified.demo}</DemoTag>}
        </div>
      </div>
    </article>
  );
}

export function DoctorCard({ doctor }: { doctor: Doctor }) {
  const t = useMessages("common");
  const locale = useLocale();
  return (
    <article className={cn(CARD, "p-6")}>
      <div className="flex items-start gap-4">
        <Monogram name={doctor.fullName} />
        <div className="min-w-0">
          <h3 className="font-heading text-lg leading-snug font-medium text-navy-950">
            <SiteLink href={`/doctors/${doctor.slug}`} className={COVER}>
              {doctor.fullName}
            </SiteLink>
          </h3>
          <p lang="en" className="mt-0.5 text-sm text-slate">{doctor.headline}</p>
        </div>
      </div>
      <dl className="mt-5 space-y-1.5 text-sm">
        <div>
          <dt className="sr-only">{t.nav.hospitals}</dt>
          <dd className="font-medium text-navy-900">
            {doctor.hospitalName}, {doctor.city}
          </dd>
        </div>
        <div>
          <dt className="sr-only">{t.nav.doctors}</dt>
          <dd className="text-slate">{fill(t.units.years, { count: doctor.yearsExperience })}</dd>
        </div>
        <div>
          <dt className="sr-only">{t.visitor.language}</dt>
          <dd className="text-slate">{joined(doctor.languages.map((l) => languageName(l, locale)), locale)}</dd>
        </div>
      </dl>
      {doctor.demo && (
        <div className="mt-auto pt-5">
          <DemoTag>{t.verified.demo}</DemoTag>
        </div>
      )}
    </article>
  );
}

export function Stars({ rating, label }: { rating: number; label: string }) {
  return (
    <span role="img" aria-label={label} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <StarIcon key={i} className={cn("size-4", i <= rating ? "fill-teal-600 text-teal-600" : "text-chart-muted")} />
      ))}
    </span>
  );
}

export function ReviewCard({ review, ratingLabel }: { review: ReviewView; ratingLabel: string }) {
  const t = useMessages("common");
  const catalogue = useMessages("catalogue");
  const locale = useLocale();
  const country = review.countryName;
  return (
    <figure className="flex h-full flex-col rounded-xl border border-line bg-white p-7">
      <Stars rating={review.rating} label={ratingLabel} />
      <blockquote lang="en" className="mt-4 flex-1">
        <p className="font-heading text-xl leading-snug font-medium text-navy-950">{review.title}</p>
        <p className="mt-3 leading-7 text-navy-800">{review.body}</p>
      </blockquote>
      <figcaption className="mt-6 border-t border-line pt-4 text-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-semibold text-navy-950">
              {review.displayName}
              {country && `, ${country.length === 2 ? countryName(country, locale) : country}`}
            </p>
            <p className="mt-0.5 text-slate">
              {[review.treatmentSlug && treatmentName(catalogue, review.treatmentSlug, review.treatmentName ?? ""), review.hospitalName].filter(Boolean).join(" · ")}
            </p>
          </div>
          {review.demo && <DemoTag>{t.demo}</DemoTag>}
        </div>
      </figcaption>
    </figure>
  );
}

export function MoreLink({ href, children }: { href: string; children: string }) {
  return (
    <SiteLink href={href} className="group/more inline-flex items-center gap-1.5 rounded-md font-medium text-teal-700 outline-none hover:text-teal-800 focus-visible:ring-3 focus-visible:ring-ring/50">
      {children}
      <ArrowRightIcon className="size-4 transition-transform group-hover/more:translate-x-0.5 rtl:rotate-180 rtl:group-hover/more:-translate-x-0.5" aria-hidden="true" />
    </SiteLink>
  );
}
