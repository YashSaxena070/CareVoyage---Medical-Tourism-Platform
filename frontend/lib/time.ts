/** The time zone of the agency and of all hospitals. */
export const INDIA = "Asia/Kolkata";

/** The wall clock of a place at a given moment, as "2026-12-23T14:30". */
export function toLocalInput(value: string | Date, timeZone: string) {
  const format = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const part = Object.fromEntries(format.formatToParts(new Date(value)).map((p) => [p.type, p.value]));
  return `${part.year}-${part.month}-${part.day}T${part.hour}:${part.minute}`;
}

/** Turns the wall clock of a place into a moment that is the same everywhere. Empty or incomplete input stays empty. */
export function fromLocalInput(local: string, timeZone: string) {
  // Browsers read even ":00Z" as some moment, so the shape is checked first
  const wanted = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local) ? Date.parse(`${local}:00Z`) : NaN;
  if (Number.isNaN(wanted)) return "";
  let moment = wanted;
  // The second round corrects times next to a change between summer and winter time
  for (let i = 0; i < 2; i++) moment += wanted - Date.parse(`${toLocalInput(new Date(moment), timeZone)}:00Z`);
  return new Date(moment).toISOString();
}

/** Today in a place, as "2026-12-23", moved by a number of days. */
export function dayIn(timeZone: string, days = 0, now = new Date()) {
  const day = new Date(`${toLocalInput(now, timeZone).slice(0, 10)}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}
