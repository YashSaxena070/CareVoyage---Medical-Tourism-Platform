"use client";

import { useMemo } from "react";
import { useAccount } from "@/components/workspace/session";
import { useLocale } from "@/i18n/client";
import { date, dateTime, longDate, relative, time, zoneName } from "@/lib/format";

const orDash = (format: (value: string) => string) => (value: string | null | undefined) => (value ? format(value) : "–");

/** Dates and times in the language of the page and in the time zone of the account. */
export function useWhen() {
  const locale = useLocale();
  const { timeZone } = useAccount();
  return useMemo(
    () => ({
      timeZone,
      date: orDash((v) => date(v, locale, timeZone)),
      longDate: orDash((v) => longDate(v, locale, timeZone)),
      time: orDash((v) => time(v, locale, timeZone)),
      dateTime: orDash((v) => dateTime(v, locale, timeZone)),
      relative: orDash((v) => relative(v, locale)),
      zone: (v?: string) => zoneName(timeZone, locale, v ? new Date(v) : new Date()),
    }),
    [locale, timeZone],
  );
}
