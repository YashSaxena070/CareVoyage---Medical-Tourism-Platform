"use client";

import { useSyncExternalStore } from "react";
import { useLocale } from "@/i18n/client";
import { dateTime, zoneName } from "@/lib/format";

const never = () => () => {};
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * A moment in the reader's own time zone. The server uses the zone of the chosen country until the browser takes over.
 * Browsers name months and zones a little differently, which is no error here.
 */
export function LocalTime({ value, zone, zoneClass = "text-slate" }: { value: string; zone: string; zoneClass?: string }) {
  const locale = useLocale();
  const timeZone = useSyncExternalStore(never, browserZone, () => zone);
  return (
    <time dateTime={value} suppressHydrationWarning>
      {dateTime(value, locale, timeZone)} <span className={zoneClass} suppressHydrationWarning>{zoneName(timeZone, locale, new Date(value))}</span>
    </time>
  );
}
