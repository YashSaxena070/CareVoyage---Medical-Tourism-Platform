"use client";

import { ArrowRightIcon, ArrowUpRightIcon, StarIcon } from "lucide-react";
import { useLocale, useMessages } from "@/i18n/client";
import { soft, specialtyName, treatmentName } from "@/i18n/names";
import { fill } from "@/i18n/text";
import { countryName, date, joined, languageName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DoctorCard as Doctor, HospitalCard as Hospital, ReviewView } from "@/types/api";
import { HospitalPicture } from "./hospital-art";
import { Monogram } from "./monogram";
import { SiteLink } from "./site-link";
import { CheckedNote, DemoTag, Tag } from "./tags";

const CARD = "sheet group relative isolate flex h-full flex-col overflow-hidden rounded-3xl hover:shadow-float has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/60";
/** Makes the whole card clickable while screen readers hear only the name. */
const COVER = "outline-none after:absolute after:inset-0 after:z-2";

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
    <article data-tilt="" className={CARD}>
      <span aria-hidden="true" className="spotlight" />
      <div className="relative m-2 overflow-hidden rounded-[1.4rem]">
        <HospitalPicture slug={hospital.slug} imageId={hospital.coverImageId} className="aspect-[16/10] transition-transform duration-1000 ease-out group-hover:scale-106" />
        <p className="glass-white absolute start-3 bottom-3 rounded-full px-3.5 py-1.5 text-sm font-medium text-ink-950">
          {hospital.city}, {hospital.state}
        </p>
      </div>
      <div className="flex flex-1 flex-col px-6 pt-3 pb-6">
        <h3 className="text-xl leading-snug font-medium tracking-tight text-ink-950">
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

/** Turns violet when the pointer or the keyboard reaches it. */
export function DoctorCard({ doctor }: { doctor: Doctor }) {
  const t = useMessages("common");
  const locale = useLocale();
  const quiet = "text-slate transition-colors duration-500 group-hover:text-white group-has-[a:focus-visible]:text-white";
  const strong = "transition-colors duration-500 group-hover:text-white group-has-[a:focus-visible]:text-white";
  return (
    <article data-tilt="" className={cn(CARD, "p-6")}>
      <span aria-hidden="true" className="violet absolute inset-0 -z-1 opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-has-[a:focus-visible]:opacity-100" />
      <div className="flex items-start justify-between gap-3">
        <Monogram name={doctor.fullName} className="size-18 text-2xl" />
        <ArrowUpRightIcon className={cn("size-5 rtl:-scale-x-100", quiet)} aria-hidden="true" />
      </div>
      <h3 className={cn("mt-6 text-xl leading-snug font-medium tracking-tight text-ink-950", strong)}>
        <SiteLink href={`/doctors/${doctor.slug}`} className={COVER}>
          {doctor.fullName}
        </SiteLink>
      </h3>
      <p lang="en" className={cn("mt-0.5 text-sm", quiet)}>{doctor.headline}</p>
      <dl className="mt-5 space-y-1.5 text-sm">
        <div>
          <dt className="sr-only">{t.nav.hospitals}</dt>
          <dd className={cn("font-medium text-ink-900", strong)}>
            {doctor.hospitalName}, {doctor.city}
          </dd>
        </div>
        <div>
          <dt className="sr-only">{t.nav.doctors}</dt>
          <dd className={quiet}>{fill(t.units.years, { count: doctor.yearsExperience })}</dd>
        </div>
        <div>
          <dt className="sr-only">{t.visitor.language}</dt>
          <dd className={quiet}>{joined(doctor.languages.map((l) => languageName(l, locale)), locale)}</dd>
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
        <StarIcon key={i} className={cn("size-4.5", i <= rating ? "fill-brand-600 text-brand-600" : "text-chart-muted")} />
      ))}
    </span>
  );
}

export function ReviewCard({ review, ratingLabel, large }: { review: ReviewView; ratingLabel: string; large?: boolean }) {
  const t = useMessages("common");
  const catalogue = useMessages("catalogue");
  const locale = useLocale();
  const country = review.countryName;
  return (
    <figure className={cn("sheet flex h-full flex-col rounded-[2rem] p-7", large && "bg-white! bg-none! shadow-float sm:p-10")}>
      <Stars rating={review.rating} label={ratingLabel} />
      <blockquote lang="en" className="mt-5 flex-1">
        <p className={cn("leading-tight font-medium tracking-tight text-ink-950", large ? "text-2xl sm:text-4xl" : "text-2xl")}>{review.title}</p>
        <p className={cn("mt-4 leading-7 text-ink-800", large && "sm:text-lg sm:leading-8")}>{review.body}</p>
      </blockquote>
      <figcaption className="mt-7 flex items-center gap-4 border-t border-line pt-5 text-sm">
        <Monogram name={review.displayName} className="size-12 text-base" />
        <div className="min-w-0 flex-1">
          <p className="font-medium text-ink-950">
            {review.displayName}
            {country && `, ${country.length === 2 ? countryName(country, locale) : country}`}
          </p>
          <p className="mt-0.5 text-slate">
            {[review.treatmentSlug && soft(treatmentName(catalogue, review.treatmentSlug, review.treatmentName ?? "")), review.hospitalName].filter(Boolean).join(" · ")}
          </p>
        </div>
        {review.demo && <DemoTag>{t.demo}</DemoTag>}
      </figcaption>
    </figure>
  );
}

export function MoreLink({ href, children, night }: { href: string; children: string; night?: boolean }) {
  return (
    <SiteLink
      href={href}
      className={cn(
        "group/more inline-flex items-center gap-3 rounded-full py-1.5 ps-5 pe-1.5 font-medium outline-none transition-colors duration-300 focus-visible:ring-3 focus-visible:ring-ring/60",
        night ? "bg-white/15 text-white ring-1 ring-white/25 ring-inset hover:bg-white hover:text-ink-950" : "bg-white text-ink-950 shadow-soft hover:bg-ink-950 hover:text-white",
      )}
    >
      {children}
      <span className="grid size-9 place-items-center rounded-full bg-brand-600 text-white transition-transform duration-500 ease-out group-hover/more:rotate-[-38deg] rtl:group-hover/more:rotate-[38deg]">
        <ArrowRightIcon className="size-4.5 rtl:rotate-180" aria-hidden="true" />
      </span>
    </SiteLink>
  );
}
