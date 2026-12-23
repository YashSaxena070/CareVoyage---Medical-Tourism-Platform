"use client";

import { ChevronDownIcon, GlobeIcon, LanguagesIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { useLocale, useMessages } from "@/i18n/client";
import { LOCALES, LOCALE_NAMES, localePath, splitPath, type Locale } from "@/i18n/config";
import { fill } from "@/i18n/text";
import { countryName, currencyName } from "@/lib/format";
import { saveLocale, savePlace } from "@/lib/preferences";

export interface Place {
  code: string;
  currency: string;
}

const TRIGGER =
  "inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[0.8125rem] text-white/90 outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-300 aria-expanded:bg-white/10";

export function VisitorMenu({ countries, currencies, country, currency }: { countries: Place[]; currencies: string[]; country: string; currency: string }) {
  const t = useMessages("common");
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState({ country, currency });
  const [pending, startTransition] = useTransition();
  const sorted = countries.map((c) => ({ ...c, name: countryName(c.code, locale) })).sort((a, b) => a.name.localeCompare(b.name, locale));

  const chooseCountry = (code: string) => {
    const own = countries.find((c) => c.code === code)?.currency ?? "USD";
    setChoice({ country: code, currency: currencies.includes(own) ? own : "USD" });
  };
  const apply = () => {
    savePlace(choice.country, choice.currency);
    setOpen(false);
    startTransition(() => router.refresh());
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setChoice({ country, currency });
        setOpen(next);
      }}
    >
      <PopoverTrigger className={TRIGGER} aria-busy={pending}>
        <GlobeIcon className="size-3.5" aria-hidden="true" />
        <span>{fill(t.visitor.button, { country: countryName(country, locale), currency })}</span>
        <ChevronDownIcon className="size-3.5 opacity-70" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <PopoverHeader>
          <PopoverTitle>{t.visitor.title}</PopoverTitle>
          <PopoverDescription>{t.visitor.text}</PopoverDescription>
        </PopoverHeader>
        <Field>
          <FieldLabel htmlFor="visitor-country">{t.visitor.country}</FieldLabel>
          <NativeSelect id="visitor-country" className="w-full" value={choice.country} onChange={(e) => chooseCountry(e.target.value)}>
            {sorted.map((c) => (
              <NativeSelectOption key={c.code} value={c.code}>
                {c.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="visitor-currency">{t.visitor.currency}</FieldLabel>
          <NativeSelect id="visitor-currency" className="w-full" value={choice.currency} onChange={(e) => setChoice({ ...choice, currency: e.target.value })}>
            {currencies.map((c) => (
              <NativeSelectOption key={c} value={c}>
                {`${c} – ${currencyName(c, locale)}`}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Button onClick={apply}>{t.save}</Button>
      </PopoverContent>
    </Popover>
  );
}

/** Changing the language loads the page again, because the text direction and every text change with it. */
export function LanguageMenu({ dark = true }: { dark?: boolean }) {
  const t = useMessages("common");
  const locale = useLocale();
  const pathname = usePathname();
  const change = (next: string) => {
    saveLocale(next as Locale);
    const { locale: prefix, path } = splitPath(pathname);
    const prefixed = prefix !== null || locale === "en";
    const isPublic = !/^\/(login|register|verify-email|forgot-password|reset-password|patient|account)(\/|$)/.test(path);
    window.location.assign((isPublic && prefixed ? localePath(next as Locale, path) : path) + window.location.search);
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={dark ? TRIGGER : "inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm text-navy-800 outline-none hover:bg-mist focus-visible:ring-3 focus-visible:ring-ring/50"}
        aria-label={`${t.visitor.language}: ${LOCALE_NAMES[locale]}`}
      >
        <LanguagesIcon className="size-3.5" aria-hidden="true" />
        <span>{LOCALE_NAMES[locale]}</span>
        <ChevronDownIcon className="size-3.5 opacity-70" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={locale} onValueChange={change}>
          {LOCALES.map((l) => (
            <DropdownMenuRadioItem key={l} value={l} lang={l}>
              {LOCALE_NAMES[l]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
