import { z } from "zod";
import type { Dictionary } from "@/i18n/en";
import { fill } from "@/i18n/text";

export type ErrorTexts = Dictionary["common"]["errors"];

/** Bookings happen in India, so their times are entered as the clock there shows them. */
export const INDIA = "Asia/Kolkata";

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
