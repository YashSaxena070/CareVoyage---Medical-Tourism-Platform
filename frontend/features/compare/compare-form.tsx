"use client";

import { usePathname, useRouter } from "next/navigation";
import { useId, useTransition, type ReactNode } from "react";
import { Combobox, type ComboboxOption } from "@/components/combobox";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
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
    <div>
      <Label htmlFor={id + key} className="mb-1.5">
        {label}
      </Label>
      <NativeSelect id={id + key} className="w-full bg-white" value={values[key]} onChange={(e) => change({ [key]: e.target.value })}>
        {options.map(([value, text]) => (
          <NativeSelectOption key={value} value={value}>
            {text}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );

  return (
    <>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="sm:col-span-2 lg:col-span-1">
          <Label htmlFor={`${id}t`} className="mb-1.5">
            {planner.treatment}
          </Label>
          <Combobox
            id={`${id}t`}
            options={treatments}
            value={values.treatment}
            onChange={(treatment) => change({ treatment })}
            placeholder={planner.treatmentPlaceholder}
            search={planner.treatmentSearch}
            empty={common.empty.title}
          />
        </div>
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
