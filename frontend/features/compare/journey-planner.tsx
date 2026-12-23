"use client";

import { useRouter } from "next/navigation";
import { useId, useTransition } from "react";
import { Combobox, type ComboboxOption } from "@/components/combobox";
import { SiteLink } from "@/components/site/site-link";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useLocale, useMessages } from "@/i18n/client";
import { placeName } from "@/i18n/names";
import { dayRange, fill } from "@/i18n/text";
import { countryName, estimate, estimateRange, joined } from "@/lib/format";
import { savePlace } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import type { Comparison } from "@/types/api";
import { PART_COLORS, partsOf } from "./parts";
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

/** The start of the home page: a question on one side, the journey it leads to on the other. */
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
    <div className="page-width grid items-center gap-x-16 gap-y-12 pt-12 pb-16 md:pt-16 lg:grid-cols-[1.08fr_0.92fr] lg:pb-24">
      <div>
        <h1 className="display text-[2.6rem] sm:text-5xl lg:text-[3.6rem]">{title}</h1>
        <p className="mt-6 max-w-xl text-lg leading-8 text-slate">{text}</p>
        <div className="mt-9 grid max-w-xl gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor={`${id}-t`} className="mb-1.5">
              {t.treatment}
            </Label>
            <Combobox
              id={`${id}-t`}
              className="h-12 text-base"
              options={treatments}
              value={input.treatment}
              onChange={(value) => void update({ treatment: value })}
              placeholder={t.treatmentPlaceholder}
              search={t.treatmentSearch}
              empty={common.empty.title}
            />
          </div>
          <div>
            <Label htmlFor={`${id}-c`} className="mb-1.5">
              {t.country}
            </Label>
            <NativeSelect id={`${id}-c`} className="w-full bg-white" value={input.country} onChange={(e) => chooseCountry(e.target.value)}>
              {places.map((c) => (
                <NativeSelectOption key={c.code} value={c.code}>
                  {c.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <div>
            <Label htmlFor={`${id}-n`} className="mb-1.5">
              {t.companions}
            </Label>
            <NativeSelect id={`${id}-n`} className="w-full bg-white" value={input.companions} onChange={(e) => void update({ companions: Number(e.target.value) })}>
              {t.companionOptions.map((label, n) => (
                <NativeSelectOption key={label} value={n}>
                  {label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button asChild size="lg">
            <SiteLink href={`/compare?${query}`}>{t.submit}</SiteLink>
          </Button>
          <Button asChild size="lg" variant="outline">
            <SiteLink href={`/consultation?treatment=${input.treatment}`}>{t.ask}</SiteLink>
          </Button>
        </div>
        <p className="mt-4 text-sm text-slate">{t.free}</p>
      </div>
      <JourneyCard comparison={result} treatment={treatment} pending={pending} failed={failed} />
    </div>
  );
}

function JourneyCard({ comparison, treatment, pending, failed }: { comparison: Comparison | null; treatment: string; pending: boolean; failed: boolean }) {
  const t = useMessages("planner");
  const common = useMessages("common");
  const locale = useLocale();
  if (!comparison?.indiaTotal) {
    return <div className="rounded-2xl border border-line bg-mist p-8 leading-7 text-slate">{comparison && !failed ? t.noIndia : t.failed}</div>;
  }
  // Without figures for the journey the total is not the price of everything
  const complete = comparison.travelEvidence !== null;
  const currency = comparison.rate.currency;
  const country = countryName(comparison.country.code, locale);
  const { stayMinDays: min, stayMaxDays: max, savings, home } = comparison;
  return (
    <section
      aria-label={t.cardLabel}
      aria-live="polite"
      aria-busy={pending}
      className={cn("overflow-hidden rounded-2xl border border-line bg-white shadow-[0_32px_70px_-40px_rgba(11,31,51,0.55)] transition-opacity", pending && "opacity-60")}
    >
      <div className="bg-navy-950 px-6 pt-5 pb-6 text-white sm:px-8">
        <p className="text-sm text-white/70">{t.cardLabel}</p>
        <div className="mt-3 flex items-center gap-4 font-heading text-xl sm:text-2xl">
          <span className="min-w-0 truncate">{country}</span>
          <span aria-hidden="true" className="relative h-px min-w-10 flex-1 bg-teal-300/70">
            <span className="absolute start-0 top-1/2 size-2 -translate-y-1/2 rounded-full bg-teal-300" />
            <span className="absolute end-0 top-1/2 size-3 -translate-y-1/2 rounded-full border-2 border-teal-300 bg-navy-950" />
          </span>
          <span>{t.india}</span>
        </div>
        <p className="mt-3 text-[0.9375rem] text-white/85">
          {joined([treatment, dayRange(common.units, min, max)], locale)}
        </p>
      </div>
      <div className="px-6 py-6 sm:px-8">
        <ol className="relative space-y-4">
          <span aria-hidden="true" className="journey-draw absolute start-[0.3125rem] top-3 bottom-3 w-0.5 bg-teal-100" />
          {partsOf(comparison).map((part) => (
            <li key={part.code} className="relative flex items-baseline justify-between gap-4 ps-7 text-[0.9375rem]">
              <span aria-hidden="true" className="absolute start-0 top-1.5 size-3 rounded-full border-2 bg-white" style={{ borderColor: PART_COLORS[part.code] }} />
              <span>{t.lines[part.code]}</span>
              <span className="shrink-0 text-end tabular-nums text-navy-800">{estimateRange(part.range.min, part.range.max, currency, locale)}</span>
            </li>
          ))}
        </ol>
        <dl className="mt-6 space-y-2 border-t border-dashed border-line pt-5">
          <div className="flex items-baseline justify-between gap-4 font-semibold">
            <dt>{complete ? t.total : t.part}</dt>
            <dd className="text-end tabular-nums">{estimateRange(comparison.indiaTotal.min, comparison.indiaTotal.max, currency, locale)}</dd>
          </div>
          {home && (
            <div className="flex items-baseline justify-between gap-4 text-slate">
              <dt>{fill(t.home, { place: placeName(common, comparison.country.code) })}</dt>
              <dd className="text-end tabular-nums">{estimateRange(home.min, home.max, currency, locale)}</dd>
            </div>
          )}
        </dl>
        <p className={cn("mt-5 rounded-lg px-4 py-3 font-heading text-xl font-medium", savings?.likely ? "bg-green-50 text-green-700" : "bg-mist text-navy-800")}>
          {savings ? (savings.likely ? fill(t.less, { amount: estimate(savings.typical, currency, locale) }) : t.notLess) : complete ? t.noHome : t.noTravel}
        </p>
        <p className="mt-3 text-sm text-slate">{failed ? t.failed : common.price.marketEstimate}</p>
      </div>
    </section>
  );
}
