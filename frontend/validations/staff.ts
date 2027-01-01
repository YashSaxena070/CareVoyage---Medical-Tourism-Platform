import { z } from "zod";
import { dayIn, fromLocalInput } from "@/lib/time";
import { email, INDIA, optionalText, position, text, wholeNumber, type ErrorTexts } from "./common";

/** The pages of the staff are in English, and so are the messages that only they see. */

const day = (t: ErrorTexts) => z.string().min(1, t.required).regex(/^\d{4}-\d{2}-\d{2}$/, t.date);

export const plain = (amount: string) => amount.replace(/[,\s]/g, "");
/** Reads an amount the way people type it, also as "1,25,000". */
export const amountOf = (typed: string) => Number(plain(typed)) || 0;
export const rupees = (t: ErrorTexts, min = 0) =>
  z
    .string()
    .trim()
    .min(1, t.required)
    .refine((v) => /^\d{1,12}(\.\d{1,2})?$/.test(plain(v)) && amountOf(v) >= min, min > 0 ? `Enter an amount of at least ${min} rupee.` : "Enter an amount in rupees, for example 125000.")
    .transform(amountOf);

/** A number that can stay empty. */
export const optionalWhole = (t: ErrorTexts, min: number, max: number) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) >= min && Number(v) <= max), `Enter a number between ${min} and ${max}.`)
    .transform((v) => (v === "" ? null : Number(v)));

/** A list typed with one entry per line. */
export const lines = (t: ErrorTexts, { count, length, min = 0 }: { count: number; length: number; min?: number }) =>
  z
    .string()
    .transform((v) => v.split("\n").map((entry) => entry.trim()).filter(Boolean))
    .refine((v) => v.length >= min, t.required)
    .refine((v) => v.length <= count, `Use up to ${count} lines.`)
    .refine((v) => v.every((entry) => entry.length <= length), `Keep each line below ${length} characters.`);

/** A moment in the future, typed as the clock of the account shows it. */
export const futureMoment = (t: ErrorTexts, timeZone: string) =>
  z
    .string()
    .min(1, t.required)
    .refine((v) => fromLocalInput(v, timeZone) > new Date().toISOString(), "Choose a time in the future.")
    .transform((v) => fromLocalInput(v, timeZone));

export const doctorChoice = z.object({ doctorId: z.string().min(1, "Choose a doctor.") });

export const proposeSchema = (t: ErrorTexts) =>
  z.object({
    slotIds: z.array(z.string()).min(1, "Choose at least one time.").max(8, "Offer up to eight times."),
    language: z.string().min(2, t.required),
    interpreterRequired: z.boolean(),
    noteToPatient: optionalText(t, 600),
  });

export const rescheduleSchema = (t: ErrorTexts) => z.object({ slotIds: z.array(z.string()).length(1, "Choose the new time."), reason: text(t, 400) });

export const validitySchema = (t: ErrorTexts) =>
  z.object({
    validUntil: z
      .string()
      .min(1, t.required)
      .refine((v) => v > dayIn(INDIA) && v <= dayIn(INDIA, 180), "Choose a day within the next 180 days."),
  });

export const assessmentSchema = (t: ErrorTexts) =>
  z
    .object({
      outcome: z.string().min(1, "Choose your result."),
      clinicalSummary: text(t, 6000),
      proposedPlan: text(t, 6000),
      requiredTests: optionalText(t, 3000),
      followUpInstructions: optionalText(t, 3000),
      estimatedStayDays: optionalWhole(t, 0, 180),
      estimatedRecoveryDays: optionalWhole(t, 0, 365),
      tourismClearance: z.boolean(),
    })
    .superRefine((v, ctx) => {
      if (v.outcome !== "SUITABLE") return;
      for (const field of ["estimatedStayDays", "estimatedRecoveryDays"] as const) {
        if (v[field] === null) ctx.addIssue({ code: "custom", path: [field], message: "The quotation needs this estimate." });
      }
    });

export const followUpSchema = (t: ErrorTexts, timeZone: string) => z.object({ title: text(t, 200), instructions: text(t, 4000), dueAt: futureMoment(t, timeZone) });

export const periodSchema = (t: ErrorTexts, timeZone: string) =>
  z
    .object({ day: day(t), from: z.string().min(1, t.required), until: z.string().min(1, t.required), weeks: z.string() })
    .refine((v) => v.until > v.from, { path: ["until"], message: "The end must be after the start." })
    .refine((v) => fromLocalInput(`${v.day}T${v.from}`, timeZone) > new Date().toISOString(), { path: ["day"], message: "Choose a time in the future." });

export const quotationSchema = (t: ErrorTexts) =>
  z.object({
    title: text(t, 200),
    estimatedStayDays: wholeNumber(t, 0, 180),
    estimatedRecoveryDays: wholeNumber(t, 0, 365),
    validUntil: day(t).refine((v) => v > dayIn(INDIA) && v <= dayIn(INDIA, 180), "Choose a day within the next 180 days."),
    items: z
      .array(z.object({ category: z.string().min(1, t.required), description: text(t, 300), quantity: wholeNumber(t, 1, 1000), unitAmountInr: rupees(t), estimate: z.boolean() }))
      .min(1, "Add at least one line.")
      .max(60, "Use up to 60 lines."),
    exclusions: lines(t, { count: 30, length: 300 }),
    terms: text(t, 6000),
  });

export const doctorSchema = (t: ErrorTexts) =>
  z.object({
    fullName: text(t, 160),
    headline: text(t, 200),
    bio: text(t, 4000),
    qualifications: lines(t, { count: 12, length: 160, min: 1 }),
    registrationCouncil: text(t, 160),
    registrationNumber: text(t, 80),
    yearsExperience: wholeNumber(t, 0, 70),
    languages: z.array(z.string()).min(1, "Choose at least one language.").max(12, "Choose up to twelve languages."),
    consultationFeeInr: rupees(t),
    consultationMinutes: wholeNumber(t, 10, 120),
    specialtySlugs: z.array(z.string()).min(1, "Choose at least one specialty.").max(12, "Choose up to twelve specialties."),
    featured: z.boolean(),
  });

export const hospitalSchema = (t: ErrorTexts) =>
  z.object({
    name: text(t, 180),
    city: text(t, 80),
    state: text(t, 80),
    address: text(t, 300),
    summary: text(t, 400),
    description: text(t, 6000),
    contactEmail: email(t),
    contactPhone: text(t, 32),
    website: optionalText(t, 300).refine((v) => v === "" || /^https?:\/\/\S+\.\S+$/.test(v), "Enter a full address that starts with https://"),
    establishedYear: optionalWhole(t, 1800, 2100),
    bedCount: optionalWhole(t, 1, 20000),
    nearestAirport: optionalText(t, 120),
    airportDistanceKm: optionalWhole(t, 0, 1000),
    facilities: lines(t, { count: 40, length: 120 }),
    languages: z.array(z.string()).min(1, "Choose at least one language.").max(20, "Choose up to twenty languages."),
    specialtySlugs: z.array(z.string()).min(1, "Choose at least one specialty.").max(12, "Choose up to twelve specialties."),
    featured: z.boolean(),
    position,
  });

export const packageSchema = (t: ErrorTexts) =>
  z
    .object({
      treatmentSlug: z.string().min(1, t.required),
      packageName: text(t, 160),
      description: text(t, 600),
      priceMinInr: rupees(t, 1),
      priceMaxInr: rupees(t, 1),
      stayDays: wholeNumber(t, 0, 180),
      included: lines(t, { count: 20, length: 200, min: 1 }),
      excluded: lines(t, { count: 20, length: 200 }),
    })
    .refine((v) => v.priceMaxInr >= v.priceMinInr, { path: ["priceMaxInr"], message: "The highest price cannot be below the lowest." });

export const accreditationSchema = (t: ErrorTexts) =>
  z
    .object({ body: text(t, 120), certificateNumber: text(t, 120), validFrom: day(t), validUntil: day(t) })
    .refine((v) => v.validUntil > v.validFrom && v.validUntil >= dayIn(INDIA), { path: ["validUntil"], message: "Enter a certificate that is still valid." });
