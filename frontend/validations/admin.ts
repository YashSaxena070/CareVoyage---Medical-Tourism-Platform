import { z } from "zod";
import { dayIn } from "@/lib/time";
import { email, INDIA, optionalText, PHONE, text, wholeNumber, type ErrorTexts } from "./common";
import { amountOf, lines, plain } from "./staff";

/** Forms that only administrators see. They are in English, like every page of the staff. */

/** Only a few things can be free, for example a visa. */
const amount = (t: ErrorTexts, free = false) =>
  z
    .string()
    .trim()
    .min(1, t.required)
    .refine((v) => /^\d{1,12}(\.\d{1,2})?$/.test(plain(v)) && (free || amountOf(v) > 0), "Enter an amount, for example 28500.")
    .transform(amountOf);

const UPSIDE_DOWN = "The highest value cannot be below the lowest one.";
const reliability = z.enum(["ILLUSTRATIVE", "LOW", "MEDIUM", "HIGH"]);

type Report = (path: string, message: string) => void;

/** A figure is only as good as the day on which somebody looked at its source. */
const checkDay = (v: { reliability: string; lastVerifiedOn: string }, report: Report) => {
  if (v.lastVerifiedOn > dayIn(INDIA)) report("lastVerifiedOn", "This date is in the future.");
  if (v.reliability !== "ILLUSTRATIVE" && !v.lastVerifiedOn) report("lastVerifiedOn", "Enter the day on which you checked the source.");
};

export const benchmarkSchema = (t: ErrorTexts) =>
  z
    .object({
      treatmentSlug: z.string().min(1, "Choose a treatment."),
      countryCode: z.string().min(1, "Choose a country."),
      amountMin: amount(t),
      amountMax: amount(t),
      currency: z.string().min(1, t.required),
      reliability,
      sourceName: optionalText(t, 200),
      sourceUrl: optionalText(t, 500).refine((v) => v === "" || /^https?:\/\/\S+$/.test(v), "Enter a full web address that starts with https://."),
      lastVerifiedOn: z.string(),
      notes: optionalText(t, 500),
    })
    .superRefine((v, ctx) => {
      const report: Report = (path, message) => ctx.addIssue({ code: "custom", path: [path], message });
      if (v.amountMax < v.amountMin) report("amountMax", UPSIDE_DOWN);
      if (v.reliability !== "ILLUSTRATIVE" && !v.sourceName) report("sourceName", "Name the source, or mark the price as illustrative.");
      checkDay(v, report);
    });

export const travelCostSchema = (t: ErrorTexts) =>
  z
    .object({
      flightMinInr: amount(t),
      flightMaxInr: amount(t),
      visaInr: amount(t, true),
      stayNightMinInr: amount(t),
      stayNightMaxInr: amount(t),
      reliability,
      sourceName: text(t, 200),
      lastVerifiedOn: z.string(),
    })
    .superRefine((v, ctx) => {
      const report: Report = (path, message) => ctx.addIssue({ code: "custom", path: [path], message });
      if (v.flightMaxInr < v.flightMinInr) report("flightMaxInr", UPSIDE_DOWN);
      if (v.stayNightMaxInr < v.stayNightMinInr) report("stayNightMaxInr", UPSIDE_DOWN);
      checkDay(v, report);
    });

export const treatmentSchema = (t: ErrorTexts) =>
  z
    .object({
      specialtySlug: z.string().min(1, "Choose a specialty."),
      name: text(t, 160),
      summary: text(t, 400),
      description: text(t, 6000),
      steps: z.array(z.object({ title: text(t, 120), detail: text(t, 600) })).min(1).max(12),
      procedureDuration: text(t, 80),
      hospitalStayMinDays: wholeNumber(t, 0, 120),
      hospitalStayMaxDays: wholeNumber(t, 0, 180),
      indiaStayMinDays: wholeNumber(t, 0, 365),
      indiaStayMaxDays: wholeNumber(t, 0, 365),
      included: lines(t, { count: 20, length: 200 }),
      excluded: lines(t, { count: 20, length: 200 }),
      additionalExpenses: lines(t, { count: 20, length: 200 }),
      medicalDisclaimer: text(t, 2000),
      popular: z.boolean(),
      published: z.boolean(),
    })
    .superRefine((v, ctx) => {
      if (v.hospitalStayMaxDays < v.hospitalStayMinDays) ctx.addIssue({ code: "custom", path: ["hospitalStayMaxDays"], message: UPSIDE_DOWN });
      if (v.indiaStayMaxDays < v.indiaStayMinDays) ctx.addIssue({ code: "custom", path: ["indiaStayMaxDays"], message: UPSIDE_DOWN });
    });

export const coordinatorSchema = (t: ErrorTexts) =>
  z.object({
    languages: z.array(z.string()).min(1, "Choose at least one language.").max(10, "Choose up to ten languages."),
    maxActivePatients: wholeNumber(t, 1, 500),
    available: z.boolean(),
  });

/** Every role needs other details. The form shows only those, and so does this check. */
export const staffSchema = (t: ErrorTexts) =>
  z
    .object({
      role: z.enum(["AGENCY_COORDINATOR", "HOSPITAL_ADMIN", "DOCTOR", "TRAVEL_PARTNER", "SUPER_ADMIN"]),
      fullName: text(t, 160),
      email: email(t),
      phone: z
        .string()
        .trim()
        .refine((v) => v === "" || PHONE.test(v), t.phone),
      hospitalId: z.string(),
      doctorId: z.string(),
      languages: z.array(z.string()).max(10, "Choose up to ten languages."),
      maxActivePatients: z.string().trim(),
      companyName: optionalText(t, 180),
      cities: lines(t, { count: 20, length: 80 }),
      services: z.array(z.string()),
    })
    .superRefine((v, ctx) => {
      const report: Report = (path, message) => ctx.addIssue({ code: "custom", path: [path], message });
      if (v.role === "HOSPITAL_ADMIN" && !v.hospitalId) report("hospitalId", "Choose a hospital.");
      if (v.role === "DOCTOR" && !v.doctorId) report("doctorId", "Choose a doctor.");
      if (v.role === "TRAVEL_PARTNER") {
        if (!v.companyName) report("companyName", t.required);
        if (!v.cities?.length) report("cities", t.required);
        if (!v.services?.length) report("services", "Choose at least one service.");
      }
      if (v.role === "AGENCY_COORDINATOR") {
        if (!v.languages?.length) report("languages", "Choose at least one language.");
        if (!/^\d+$/.test(v.maxActivePatients) || Number(v.maxActivePatients) < 1 || Number(v.maxActivePatients) > 500) report("maxActivePatients", "Enter a number between 1 and 500.");
      }
    });

export const accountStatusSchema = (t: ErrorTexts, current: string) =>
  z.object({
    status: z
      .string()
      .min(1, "Choose a status.")
      .refine((v) => v !== current, "The account already has this status."),
    reason: text(t, 400),
  });

export const permissionsSchema = z.object({ permissions: z.array(z.string()).min(1, "Leave at least one permission.") });

export const settingSchema = (t: ErrorTexts, number: boolean) =>
  z.object({ value: number ? text(t, 20).regex(/^\d{1,12}(\.\d{1,4})?$/, "Enter a number, for example 6 or 7.5.") : text(t, 500) });
