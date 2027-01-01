import { saveFile } from "@/lib/api";

const stamp = (moment: string | Date) => new Date(moment).toISOString().replace(/[-:]|\.\d+/g, "");
/** Commas, semicolons and line breaks have a meaning of their own in this format. */
const plain = (text: string) => text.replace(/([\\,;])/g, "\\$1").replace(/\r?\n/g, "\\n");

interface CalendarEvent {
  id: string;
  start: string;
  end: string;
  /** Says nothing about the treatment, because calendars are often shared. */
  title: string;
  url: string;
}

/** A file for any calendar program, with a reminder one hour before. */
export function calendarFile({ id, start, end, title, url }: CalendarEvent, now = new Date()) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CareVoyage//CareVoyage//EN",
    "BEGIN:VEVENT",
    `UID:${id}@carevoyage`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${plain(title)}`,
    `URL:${url}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${plain(title)}`,
    "TRIGGER:-PT1H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export const saveToCalendar = (event: CalendarEvent) => saveFile(new Blob([calendarFile(event)], { type: "text/calendar;charset=utf-8" }), "carevoyage.ics");
