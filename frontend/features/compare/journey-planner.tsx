"use client";

import { ArrowRightIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useTransition } from "react";
import { BOX, BoxField, BoxSelect } from "@/components/box-field";
import { Combobox, type ComboboxOption } from "@/components/combobox";
import { SiteLink } from "@/components/site/site-link";
import { Words } from "@/components/site/words";
import { Button } from "@/components/ui/button";
import { useLocale, useMessages } from "@/i18n/client";
import { placeName } from "@/i18n/names";
import { dayRange, fill } from "@/i18n/text";
import { countryName, estimate, estimateRange, joined } from "@/lib/format";
import { savePlace } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import type { Comparison } from "@/types/api";
import { PART_COLORS, partsOf, typical } from "./parts";
import { useComparison, type CompareInput } from "./use-comparison";

interface Props {
  title: string;
  text: string;
  treatments: ComboboxOption[];
  countries: { code: string; currency: string }[];
  currencies: string[];
  input: CompareInput;
  initial: Comparison | null;
}

/** A question on one side, the journey it leads to on the other. */
export function JourneyPlanner({ title, text, treatments, countries, currencies, input: first, initial }: Props) {
  const t = useMessages("planner");
  const common = useMessages("common");
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const [, startTransition] = useTransition();
  const { input, result, pending, failed, update } = useComparison(first, initial);
  const places = countries.map((c) => ({ ...c, name: countryName(c.code, locale) })).sort((a, b) => a.name.localeCompare(b.name, locale));
  const treatment = treatments.find((o) => o.value === input.treatment)?.label ?? "";

  const chooseCountry = (country: string) => {
    const own = countries.find((c) => c.code === country)?.currency ?? "USD";
    const currency = currencies.includes(own) ? own : "USD";
    savePlace(country, currency);
    void update({ country, currency });
    // The rest of the page shows prices too
    startTransition(() => router.refresh());
  };
  const query = new URLSearchParams({ treatment: input.treatment, country: input.country, currency: input.currency, companions: String(input.companions) });

  return (
    <div className="grid items-center gap-x-16 gap-y-12 lg:grid-cols-[1.05fr_0.95fr]">
      <div>
        <h2 data-reveal="words" className="display text-[2.4rem] sm:text-5xl lg:text-[4rem]">
          <Words text={title} />
        </h2>
        <p data-reveal="" className="mt-5 max-w-xl text-lg leading-8 text-ink-800">{text}</p>
        <div data-reveal="" className="mt-9 grid max-w-xl gap-3 sm:grid-cols-2">
          <BoxField id={`${id}-t`} label={t.treatment} className="sm:col-span-2">
            <Combobox
              id={`${id}-t`}
              className={cn(BOX, "flex")}
              options={treatments}
              value={input.treatment}
              onChange={(value) => void update({ treatment: value })}
              placeholder={t.treatmentPlaceholder}
              search={t.treatmentSearch}
              empty={common.empty.title}
            />
          </BoxField>
          <BoxSelect id={`${id}-c`} label={t.country} value={input.country} onChange={(e) => chooseCountry(e.target.value)}>
            {places.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </BoxSelect>
          <BoxSelect id={`${id}-n`} label={t.companions} value={input.companions} onChange={(e) => void update({ companions: Number(e.target.value) })}>
            {t.companionOptions.map((label, n) => (
              <option key={label} value={n}>
                {label}
              </option>
            ))}
          </BoxSelect>
        </div>
        <div data-reveal="" className="mt-7 flex flex-wrap items-center gap-3">
          <Button asChild size="lg">
            <SiteLink href={`/compare?${query}`}>
              {t.submit}
              <ArrowRightIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
            </SiteLink>
          </Button>
          <Button asChild size="lg" variant="outline">
            <SiteLink href={`/consultation?treatment=${input.treatment}`}>{t.ask}</SiteLink>
          </Button>
        </div>
        <p className="mt-5 text-sm text-slate">{t.free}</p>
      </div>
      <div data-reveal="zoom">
        <JourneyCard comparison={result} treatment={treatment} pending={pending} failed={failed} />
      </div>
    </div>
  );
}

const ROUTE = "M16 54 Q160 -34 304 54";

/** The whole journey as a boarding card. The bars compare the usual costs on the same scale. */
function JourneyCard({ comparison, treatment, pending, failed }: { comparison: Comparison | null; treatment: string; pending: boolean; failed: boolean }) {
  const t = useMessages("planner");
  const common = useMessages("common");
  const locale = useLocale();
  if (!comparison?.indiaTotal) {
    return <div className="sheet rounded-[2rem] p-8 leading-7 text-slate">{comparison && !failed ? t.noIndia : t.failed}</div>;
  }
  // Without figures for the journey the total is not the price of everything
  const complete = comparison.travelEvidence !== null;
  const currency = comparison.rate.currency;
  const country = countryName(comparison.country.code, locale);
  const { stayMinDays: min, stayMaxDays: max, savings, home } = comparison;
  const parts = partsOf(comparison);
  const sum = parts.reduce((all, part) => all + typical(part.range), 0);
  const scale = home && complete ? Math.max(typical(home), sum) : null;
  const width = (value: number) => `${(value / (scale ?? sum)) * 100}%`;
  return (
    <section aria-label={t.cardLabel} aria-live="polite" aria-busy={pending} className={cn("drop-shadow-[0_2.5rem_2.5rem_rgb(52_44_170/0.22)] transition-opacity duration-300", pending && "opacity-60")}>
      <div className="violet ticket-top rounded-t-[2rem] px-6 pt-6 pb-6 text-white sm:px-9">
        <p className="text-sm">{t.cardLabel}</p>
        <svg aria-hidden="true" viewBox="0 0 320 62" className="mt-1 w-full overflow-visible rtl:-scale-x-100">
          <path d={ROUTE} fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth="1.5" strokeDasharray="2 5" strokeLinecap="round" />
          <circle cx="16" cy="54" r="4" fill="#fff" />
          <circle cx="304" cy="54" r="7" fill="#fff" fillOpacity=".3" />
          <circle cx="304" cy="54" r="4" fill="#fff" />
          <g className="fly-along" style={{ offsetPath: `path("${ROUTE}")` }}>
            <circle r="13" fill="#fff" />
            <path d="M8.2 0c0-.9-1-1.5-2.2-1.5H2.3L-1.6-7.2h-1.9l1.9 5.7h-3.5L-6.6-3.6h-1.5L-7 0l-1.1 3.6h1.5l1.5-2.1h3.5l-1.9 5.7h1.9l3.9-5.7H6C7.200 1.500 8.200.9 8.200 0Z" fill="#4a40e8" />
          </g>
        </svg>
        <div className="mt-2 flex items-baseline justify-between gap-6 text-xl leading-tight font-medium tracking-tight sm:text-2xl">
          <span className="min-w-0">{country}</span>
          <span>{t.india}</span>
        </div>
        <p className="mt-2 text-[0.9375rem]">{joined([treatment, dayRange(common.units, min, max)], locale)}</p>
      </div>
      <div className="ticket-bottom rounded-b-[2rem] bg-white px-6 pt-1 pb-7 sm:px-9">
        <div aria-hidden="true" className="border-t-2 border-dashed border-brand-200" />
        <ul className="mt-6 space-y-3">
          {parts.map((part) => (
            <li key={part.code} className="flex items-baseline justify-between gap-4 text-[0.9375rem]">
              <span className="flex items-baseline gap-3">
                <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: PART_COLORS[part.code] }} />
                {t.lines[part.code]}
              </span>
              <span className="shrink-0 text-end text-ink-800 tabular-nums">{estimateRange(part.range.min, part.range.max, currency, locale)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-6 space-y-4 border-t border-line pt-5">
          <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-2">
            <dt className="text-ink-950">{complete ? t.total : t.part}</dt>
            <dd className="text-end text-xl font-medium tracking-tight text-ink-950 tabular-nums sm:text-2xl">{estimateRange(comparison.indiaTotal.min, comparison.indiaTotal.max, currency, locale)}</dd>
            <dd aria-hidden="true" className="col-span-2 flex h-2.5 gap-0.5">
              {parts.map((part, i) => (
                <span key={part.code} className={cn("min-w-0.5 transition-[width] duration-700 ease-out", i === 0 && "rounded-s-[4px]", i === parts.length - 1 && "rounded-e-[4px]")} style={{ width: width(typical(part.range)), background: PART_COLORS[part.code] }} />
              ))}
            </dd>
          </div>
          {home && (
            <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-2 text-slate">
              <dt>{fill(t.home, { place: placeName(common, comparison.country.code) })}</dt>
              <dd className="text-end tabular-nums">{estimateRange(home.min, home.max, currency, locale)}</dd>
              {scale && (
                <dd aria-hidden="true" className="col-span-2 h-2.5">
                  <span className="block h-full rounded-[4px] bg-chart-muted transition-[width] duration-700 ease-out" style={{ width: width(typical(home)) }} />
                </dd>
              )}
            </div>
          )}
        </dl>
        <p className={cn("mt-6 rounded-2xl px-5 py-4 text-xl leading-snug font-medium tracking-tight", savings?.likely ? "bg-green-50 text-green-700" : "bg-brand-50 text-ink-900")}>
          {savings ? (savings.likely ? fill(t.less, { amount: estimate(savings.typical, currency, locale) }) : t.notLess) : complete ? t.noHome : t.noTravel}
        </p>
        <p className="mt-4 text-sm text-slate">{failed ? t.failed : common.price.marketEstimate}</p>
      </div>
    </section>
  );
}
