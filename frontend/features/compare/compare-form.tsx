"use client";

import { usePathname, useRouter } from "next/navigation";
import { useId, useTransition, type ReactNode } from "react";
import { BOX, BoxField, BoxSelect } from "@/components/box-field";
import { Combobox, type ComboboxOption } from "@/components/combobox";
import { useLocale, useMessages } from "@/i18n/client";
import { countryName, currencyName } from "@/lib/format";
import { savePlace } from "@/lib/preferences";
import { cn } from "@/lib/utils";

export interface CompareValues {
  treatment: string;
  country: string;
  currency: string;
  companions: string;
  hospital: string;
}

/** The choices are part of the address, so a comparison can be shared. */
export function CompareForm({ values, treatments, countries, currencies, hospitals, children }: {
  values: CompareValues;
  treatments: ComboboxOption[];
  countries: { code: string; currency: string }[];
  currencies: string[];
  hospitals: { slug: string; name: string }[];
  children: ReactNode;
}) {
  const t = useMessages("compare");
  const planner = useMessages("planner");
  const common = useMessages("common");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const id = useId();
  const [pending, startTransition] = useTransition();
  const places = countries.map((c) => ({ ...c, name: countryName(c.code, locale) })).sort((a, b) => a.name.localeCompare(b.name, locale));

  const change = (patch: Partial<CompareValues>) => {
    const next = { ...values, ...patch };
    if (patch.treatment) next.hospital = "";
    if (patch.country) {
      const own = countries.find((c) => c.code === patch.country)?.currency ?? "USD";
      next.currency = currencies.includes(own) ? own : "USD";
    }
    const moved = Boolean(patch.country || patch.currency);
    if (moved) savePlace(next.country, next.currency);
    const query = new URLSearchParams(Object.entries(next).filter(([, value]) => value));
    startTransition(() => {
      router.replace(`${pathname}?${query}`, { scroll: false });
      // The header shows the country too
      if (moved) router.refresh();
    });
  };

  const select = (key: "country" | "currency" | "companions" | "hospital", label: string, options: [string, string][]) => (
    <BoxSelect id={id + key} label={label} value={values[key]} onChange={(e) => change({ [key]: e.target.value })}>
      {options.map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </BoxSelect>
  );

  return (
    <>
      <div className="enter grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <BoxField id={`${id}t`} label={planner.treatment} className="sm:col-span-2 lg:col-span-2">
          <Combobox
            id={`${id}t`}
            className={cn(BOX, "flex")}
            options={treatments}
            value={values.treatment}
            onChange={(treatment) => change({ treatment })}
            placeholder={planner.treatmentPlaceholder}
            search={planner.treatmentSearch}
            empty={common.empty.title}
          />
        </BoxField>
        {select("country", planner.country, places.map((c) => [c.code, c.name]))}
        {select("companions", planner.companions, planner.companionOptions.map((label, n) => [String(n), label]))}
        {select("currency", t.currency, currencies.map((c) => [c, `${c} – ${currencyName(c, locale)}`]))}
        {select("hospital", t.hospital, [["", t.anyHospital], ...hospitals.map((h): [string, string] => [h.slug, h.name])])}
      </div>
      <div aria-live="polite" aria-busy={pending} className={cn("transition-opacity", pending && "opacity-50")}>
        {children}
      </div>
    </>
  );
}
