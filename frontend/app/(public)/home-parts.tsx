import { ArrowUpRightIcon, BedDoubleIcon, CarFrontIcon, FileCheckIcon, FileLockIcon, LanguagesIcon, PlaneIcon, ReceiptTextIcon, ShieldCheckIcon, UsersIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { MoreLink } from "@/components/site/cards";
import { Bubble, OrganPicture, Orbits } from "@/components/site/decor";
import { CountUp } from "@/components/site/motion";
import { Section, SectionHeading } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { DemoTag } from "@/components/site/tags";
import { Words } from "@/components/site/words";
import { modelOf } from "@/features/organ/atlas";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/en";
import { capital, placeName, soft, specialtyName, treatmentName } from "@/i18n/names";
import { fill } from "@/i18n/text";
import { estimateRange, percent } from "@/lib/format";
import type { Visitor } from "@/lib/server/catalogue";
import type { Comparison, SpecialtyView, TreatmentCard } from "@/types/api";

/** The parts of the home page that are used nowhere else. */

export function FactCards({ dict }: { dict: Dictionary }) {
  const { home: t } = dict;
  const icons = [ShieldCheckIcon, ReceiptTextIcon, FileLockIcon];
  return (
    <section className="page-width pt-14 md:pt-20">
      <h2 className="sr-only">{t.factsTitle}</h2>
      <ul data-reveal="list" className="grid gap-3 md:grid-cols-3 md:gap-5">
        {t.facts.map((fact, i) => {
          const Icon = icons[i] ?? ShieldCheckIcon;
          return (
            <li key={fact.title}>
              <div data-tilt="" className="sheet relative h-full overflow-hidden rounded-[2rem] p-7">
                <span aria-hidden="true" className="spotlight" />
                <Bubble><Icon /></Bubble>
                <h3 className="mt-6 text-xl font-medium tracking-tight text-ink-950">{fact.title}</h3>
                <p className="mt-2 leading-6 text-slate">{fact.text}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The usual prices at home and in India for the treatments people ask about most. */
export function PopularTable({ dict, locale, visitor, popular }: { dict: Dictionary; locale: Locale; visitor: Visitor; popular: { treatment: TreatmentCard; comparison: Comparison | null }[] }) {
  const { home: t, catalogue, common } = dict;
  const place = placeName(common, visitor.country);
  const head = "py-4 text-sm font-normal text-slate";
  return (
    <Section>
      <SectionHeading title={t.popularTitle} text={fill(t.popularText, { place })} />
      <div data-reveal="" className="sheet rounded-[2rem] p-2 shadow-float sm:p-3">
        <div className="relative overflow-x-auto rounded-[1.6rem]">
          <table className="w-full min-w-[48rem] border-separate border-spacing-0">
            <thead>
              <tr>
                <th scope="col" className={`${head} ps-5 pe-4 text-start`}>{t.popularTreatment}</th>
                <th scope="col" className={`${head} px-4 text-end`}>{capital(fill(t.popularHome, { place }))}</th>
                <th scope="col" className={`${head} px-4 text-end`}>{t.popularIndia}</th>
                <th scope="col" className={`${head} px-4 text-end`}>{t.popularDifference}</th>
                <th scope="col" className={`${head} ps-4 pe-5 text-end`}>{t.popularDays}</th>
              </tr>
            </thead>
            <tbody>
              {popular.map(({ treatment, comparison: c }) => (
                <tr key={treatment.slug} className="group relative [&>*]:border-t [&>*]:border-line [&>*]:transition-colors hover:[&>*]:bg-brand-50">
                  <th scope="row" className="py-3 ps-4 pe-4 text-start font-medium">
                    <SiteLink
                      href={`/compare?treatment=${treatment.slug}&country=${visitor.country}&currency=${visitor.currency}`}
                      className="flex items-center gap-4 text-ink-950 outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/60"
                    >
                      <OrganPicture model={modelOf(treatment.specialtySlug, treatment.slug)} size="icon" className="w-14 transition-transform duration-700 ease-out group-hover:scale-120 group-hover:-rotate-6" />
                      <span className="text-[1.0625rem] leading-snug">{treatmentName(catalogue, treatment.slug, treatment.name)}</span>
                    </SiteLink>
                  </th>
                  <td className="px-4 py-3 text-end text-slate tabular-nums">{c?.home ? estimateRange(c.home.min, c.home.max, c.rate.currency, locale) : "–"}</td>
                  <td className="px-4 py-3 text-end font-medium text-ink-950 tabular-nums">{c?.indiaTotal && c.travelEvidence ? estimateRange(c.indiaTotal.min, c.indiaTotal.max, c.rate.currency, locale) : "–"}</td>
                  <td className="px-4 py-3 text-end">
                    {c?.savings ? (
                      c.savings.likely ? (
                        <span className="rounded-full bg-green-50 px-3 py-1.5 text-sm font-medium text-green-700">{fill(t.popularLess, { percent: percent(c.savings.typicalPercent, locale) })}</span>
                      ) : (
                        <span className="text-sm text-slate">{t.popularNoSaving}</span>
                      )
                    ) : (
                      "–"
                    )}
                  </td>
                  <td className="py-3 ps-4 pe-5 text-end text-slate tabular-nums">
                    {treatment.indiaStayMinDays}–{treatment.indiaStayMaxDays}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-5 text-sm text-slate">{t.popularNote}</p>
    </Section>
  );
}

/** What we do, in one sentence that fills while you read, and how much there is to look into. */
export function Mission({ dict, numbers, cities, demo }: { dict: Dictionary; numbers: { label: string; value: number }[]; cities: string[]; demo: boolean }) {
  const { home: t, common } = dict;
  return (
    <Section className="overflow-x-clip">
      <div className="grid items-center gap-x-12 gap-y-14 lg:grid-cols-[1.12fr_0.88fr]">
        <div>
          <p className="display fill-words text-[2rem] leading-tight! md:text-5xl" style={{ "--words": t.mission.split(" ").length } as CSSProperties}>
            <Words text={t.mission} />
          </p>
          <div className="mt-12 flex flex-wrap items-center gap-3">
            <h2 className="text-lg text-slate">{t.numbersTitle}</h2>
            {demo && <DemoTag>{common.demo}</DemoTag>}
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {numbers.map(({ label, value }) => (
              <div key={label} className="sheet flex flex-col-reverse justify-end gap-1 rounded-3xl p-5">
                <dt className="text-sm text-slate">{label}</dt>
                <dd className="text-5xl leading-none font-medium tracking-[-0.05em] text-ink-950">
                  <CountUp value={value} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <Orbits model="dna" labels={cities} className="mx-auto w-full max-w-[34rem] max-sm:w-[86%]" />
      </div>
    </Section>
  );
}

export function SpecialtyGrid({ dict, specialties }: { dict: Dictionary; specialties: SpecialtyView[] }) {
  const { home: t, catalogue, common } = dict;
  return (
    <Section tone="glass">
      <SectionHeading title={t.specialtiesTitle} text={t.specialtiesText} action={<MoreLink href="/treatments">{common.actions.showAll}</MoreLink>} />
      <ul data-reveal="list" className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
        {specialties.map((s) => (
          <li key={s.slug}>
            <SiteLink
              href={`/treatments?specialty=${s.slug}`}
              data-tilt=""
              className="group glass-white relative flex h-full min-h-44 flex-col justify-end overflow-hidden rounded-[1.75rem] p-5 outline-none hover:shadow-float focus-visible:ring-3 focus-visible:ring-ring/60 md:min-h-60 md:p-6"
            >
              <span aria-hidden="true" className="spotlight" />
              <OrganPicture model={modelOf(s.slug)} className="absolute -end-5 -top-5 w-32 transition-transform duration-1000 ease-out group-hover:-translate-x-2 group-hover:translate-y-2 group-hover:scale-115 group-hover:rotate-6 md:-end-6 md:-top-6 md:w-46 rtl:group-hover:translate-x-2" />
              <span className="relative text-lg leading-tight font-medium tracking-tight text-ink-950 md:text-xl">{soft(specialtyName(catalogue, s.slug, s.name))}</span>
              {s.treatmentCount > 0 && <span className="relative mt-1 text-sm text-slate">{fill(common.units.treatments, { count: s.treatmentCount })}</span>}
              <span aria-hidden="true" className="absolute start-5 top-5 grid size-9 place-items-center rounded-full bg-white text-brand-700 opacity-0 shadow-soft transition-all duration-500 group-hover:opacity-100">
                <ArrowUpRightIcon className="size-4 rtl:-scale-x-100" />
              </span>
            </SiteLink>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const TRAVEL_ICONS: Record<string, typeof PlaneIcon> = {
  visa: FileCheckIcon, flight: PlaneIcon, pickup: CarFrontIcon, stay: BedDoubleIcon, companion: UsersIcon, interpreter: LanguagesIcon,
};

/** Everything around the treatment, at night, with an example of an itinerary. */
export function Travel({ dict }: { dict: Dictionary }) {
  const { home: t } = dict;
  return (
    <Section tone="night">
      <div className="grid items-start gap-x-14 gap-y-12 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <h2 data-reveal="words" className="display text-[2.1rem] text-white! md:text-5xl lg:text-[3.5rem]">
            <Words text={t.travelTitle} />
          </h2>
          <p data-reveal="" className="mt-5 max-w-xl text-lg leading-7 text-white/90">{t.travelText}</p>
          <ul data-reveal="list" className="mt-10 grid gap-3 sm:grid-cols-2">
            {t.travelItems.map(({ icon, title, text }) => {
              const Icon = TRAVEL_ICONS[icon];
              return (
                <li key={icon}>
                  <div data-tilt="" className="glass-light relative h-full overflow-hidden rounded-3xl p-5">
                    <span aria-hidden="true" className="spotlight" />
                    <Bubble night className="size-12"><Icon strokeWidth={1.8} /></Bubble>
                    <h3 className="mt-4 text-lg font-medium tracking-tight text-white">{title}</h3>
                    <p className="mt-1 leading-6 text-white/90">{text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="lg:sticky lg:top-24">
          <div data-reveal="zoom" className="glass-light rounded-[2rem] p-6 sm:p-8">
            <h3 className="text-2xl font-medium tracking-tight text-white">{t.exampleTitle}</h3>
            <p className="mt-1 text-sm text-white/90">{t.exampleLabel}</p>
            <div className="timeline timeline-night mt-7 ps-10!">
              <div aria-hidden="true" className="timeline-line start-2! inset-y-3!">
                <span className="fill" />
                <span className="dot" />
              </div>
              <ol className="gap-6!">
                {t.example.map((e) => (
                  <li key={e.day}>
                    <p className="text-sm font-medium text-brand-200">{e.day}</p>
                    <p className="mt-0.5 leading-6 text-white">{e.text}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}

export function Reasons({ dict }: { dict: Dictionary }) {
  const { home: t } = dict;
  return (
    <Section>
      <SectionHeading title={t.whyTitle} />
      <div className="grid items-start gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <ul data-reveal="list" className="grid gap-4 sm:grid-cols-2">
          {t.why.map((w, i) => (
            <li key={w.title}>
              <div data-tilt="" className="sheet group relative h-full overflow-hidden rounded-[2rem] p-7 sm:p-8">
                <span aria-hidden="true" className="spotlight" />
                <span aria-hidden="true" className="text-shine block w-fit pe-2 text-7xl leading-none font-medium tracking-[-0.06em] tabular-nums transition-transform duration-700 ease-out group-hover:-translate-y-1">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-10 text-xl font-medium tracking-tight text-ink-950">{w.title}</h3>
                <p className="mt-2 leading-7 text-slate">{w.text}</p>
              </div>
            </li>
          ))}
        </ul>
        <aside className="window window-night rounded-[2rem]! p-8 sm:p-10 lg:sticky lg:top-24">
          <h3 className="display text-3xl text-white! md:text-4xl">{t.notTitle}</h3>
          <p className="mt-5 text-lg leading-8 text-white">{t.notText}</p>
        </aside>
      </div>
    </Section>
  );
}
