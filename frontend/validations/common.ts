import { z } from "zod";
import type { Dictionary } from "@/i18n/en";
import { fill } from "@/i18n/text";
import type { GeoPoint } from "@/types/api";

export type ErrorTexts = Dictionary["common"]["errors"];

export { INDIA } from "@/lib/time";

/** The same limits as in the backend, which checks everything again. */
export const PHONE = /^\+?[0-9 ()-]{6,30}$/;
export const text = (t: ErrorTexts, max: number, min = 1) =>
  z
    .string()
    .trim()
    .min(1, t.required)
    .min(min, fill(t.tooShort, { count: min }))
    .max(max, fill(t.tooLong, { count: max }));
export const optionalText = (t: ErrorTexts, max: number) => z.string().trim().max(max, fill(t.tooLong, { count: max }));
/** A number typed into a text field. */
export const wholeNumber = (t: ErrorTexts, min: number, max: number) =>
  z
    .string()
    .trim()
    .min(1, t.required)
    .refine((v) => /^\d+$/.test(v) && Number(v) >= min && Number(v) <= max, fill(t.number, { min, max }))
    .transform(Number);
export const email = (t: ErrorTexts) => z.string().trim().min(1, t.required).max(254).pipe(z.email(t.email));
export const phone = (t: ErrorTexts) => z.string().trim().min(1, t.required).regex(PHONE, t.phone);
export const accepted = (t: ErrorTexts) => z.boolean().refine((value) => value, t.accept);

/** "28.5245, 77.2066", the way maps show and copy it. */
export function readPosition(value: string): GeoPoint | null {
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(value);
  const [latitude, longitude] = m ? [Number(m[1]), Number(m[2])] : [NaN, NaN];
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}
export const writePosition = (p: GeoPoint | null | undefined) => (p ? `${p.latitude}, ${p.longitude}` : "");
export const position = z
  .string()
  .refine((v) => !v.trim() || readPosition(v) !== null, "Enter latitude and longitude, for example 28.5245, 77.2066.")
  .transform(readPosition);
