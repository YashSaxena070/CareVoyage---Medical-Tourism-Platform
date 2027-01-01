"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useWhen } from "@/hooks/use-when";
import { useLocale, useMessages } from "@/i18n/client";
import { date, longMonth, number, weekday } from "@/lib/format";
import { dayIn, toLocalInput } from "@/lib/time";
import { cn } from "@/lib/utils";

export interface MonthEntry {
  /** A moment. It lands on the day that this moment has in the time zone of the reader. */
  at: string;
  label: string;
  /** The id of the element on the page that tells more. */
  target: string;
  /** Not fixed yet, for example a time that was only offered. */
  open?: boolean;
}

/** One month at a glance. Every marked day leads to its entry on the page. */
export function MonthCalendar({ entries }: { entries: MonthEntry[] }) {
  const { pages } = useMessages("common");
  const locale = useLocale();
  const when = useWhen();
  const today = dayIn(when.timeZone);
  const days = new Map<string, MonthEntry[]>();
  for (const e of [...entries].sort((a, b) => a.at.localeCompare(b.at))) {
    const day = toLocalInput(e.at, when.timeZone).slice(0, 10);
    days.set(day, [...(days.get(day) ?? []), e]);
  }
  const next = [...days.keys()].sort().find((day) => day >= today) ?? today;
  const [moved, setMoved] = useState(0);
  const [year, month] = next.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1 + moved, 1));
  // The week starts on Saturday in Arabic calendars and on Monday in the others
  const start = locale === "ar" ? 6 : 1;
  const lead = (first.getUTCDay() - start + 7) % 7;
  const length = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, i) => (i < lead || i >= lead + length ? null : i - lead + 1));
  const iso = (day: number) => new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), day)).toISOString().slice(0, 10);
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <Button variant="ghost" size="icon" aria-label={pages.previous} onClick={() => setMoved(moved - 1)}>
          <ChevronLeftIcon className="rtl:rotate-180" aria-hidden="true" />
        </Button>
        <p aria-live="polite" className="font-medium text-ink-950 first-letter:uppercase">
          {longMonth(iso(1), locale)}
        </p>
        <Button variant="ghost" size="icon" aria-label={pages.next} onClick={() => setMoved(moved + 1)}>
          <ChevronRightIcon className="rtl:rotate-180" aria-hidden="true" />
        </Button>
      </div>
      <table className="w-full table-fixed text-center text-sm tabular-nums">
        <thead>
          <tr>
            {Array.from({ length: 7 }, (_, i) => {
              // 7 January 2024 was a Sunday
              const day = `2024-01-${String(7 + start + i).padStart(2, "0")}`;
              return (
                <th key={i} scope="col" abbr={weekday(day, locale)} className="pb-1.5 text-xs font-normal text-slate">
                  {weekday(day, locale, "narrow")}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: cells.length / 7 }, (_, week) => (
            <tr key={week}>
              {cells.slice(week * 7, week * 7 + 7).map((day, i) => {
                const found = day ? days.get(iso(day)) : undefined;
                const style = "mx-auto grid size-9 place-items-center rounded-full";
                return (
                  <td key={i} className="py-0.5" aria-current={day && iso(day) === today ? "date" : undefined}>
                    {day && found ? (
                      <a
                        href={`#${found[0].target}`}
                        aria-label={`${date(iso(day), locale)}: ${found.map((e) => e.label).join(", ")}`}
                        className={cn(style, "font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/60", found.every((e) => e.open) ? "border-2 border-brand-600 text-brand-700 hover:bg-brand-50" : "bg-brand-600 text-white hover:bg-brand-700")}
                      >
                        {number(day, locale)}
                      </a>
                    ) : (
                      day && <span className={cn(style, iso(day) === today && "bg-mist font-semibold")}>{number(day, locale)}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
