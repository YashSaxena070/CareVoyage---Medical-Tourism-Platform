/** Replaces {name} placeholders: fill("Hello {name}", { name: "Ana" }). */
export function fill(text: string, values: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

interface DayTexts {
  days: string;
  daysFew: string;
  daysSame: string;
}
export const dayRange = (texts: DayTexts, min: number, max: number) => fill(min === max ? texts.daysSame : max <= 10 ? texts.daysFew : texts.days, { min, max });
