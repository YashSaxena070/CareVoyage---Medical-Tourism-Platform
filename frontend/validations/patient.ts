import { z } from "zod";
import { dayIn, fromLocalInput } from "@/lib/time";
import { INDIA, optionalText, phone, text, wholeNumber, type ErrorTexts } from "./common";

export const inquirySchema = (t: ErrorTexts) =>
  z.object({
    treatmentSlug: z.string().min(1, t.required),
    medicalHistory: text(t, 8000, 20),
    preferredHospitalSlug: z.string(),
    preferredCity: z.string(),
    preferredDate: z.string(),
    preferredLanguage: z.string().min(2, t.required),
    documentIds: z.array(z.string()),
  });

export const chosenHospitals = (message: string) => z.object({ hospitalIds: z.array(z.string()).min(1, message) });
export const chosenDocuments = (message: string) => z.object({ documentIds: z.array(z.string()).min(1, message) });

export const rideSchema = (t: ErrorTexts, past: string) =>
  z.object({
    type: z.enum(["AIRPORT_PICKUP", "AIRPORT_DROP", "HOSPITAL_TRANSFER", "PRIVATE_CAR"]),
    startsAt: z
      .string()
      .min(1, t.required)
      .refine((v) => fromLocalInput(v, INDIA) > new Date().toISOString(), past)
      .transform((v) => fromLocalInput(v, INDIA)),
    fromPlace: text(t, 160),
    toPlace: text(t, 160),
    flightNumber: optionalText(t, 20),
    passengers: wholeNumber(t, 1, 12),
    wheelchair: z.boolean(),
  });

export const helpSchema = (t: ErrorTexts) => z.object({ type: z.enum(["VISA", "FLIGHT", "SIM_CARD", "TRANSLATION", "TOURISM", "OTHER"]), note: optionalText(t, 1000) });

export const staySchema = (t: ErrorTexts, order: string) =>
  z
    .object({
      checkIn: z
        .string()
        .min(1, t.required)
        .refine((v) => v >= dayIn(INDIA), t.date),
      checkOut: z.string().min(1, t.required),
      passengers: wholeNumber(t, 1, 12),
      attendant: z.boolean(),
    })
    .refine((v) => v.checkOut > v.checkIn, { path: ["checkOut"], message: order });

export const followUpAnswerSchema = (t: ErrorTexts) => z.object({ response: text(t, 4000), needsAttention: z.boolean() });

export const reviewSchema = (t: ErrorTexts) =>
  z.object({ rating: z.number().min(1, t.required).max(5), title: text(t, 200), body: text(t, 3000), displayName: text(t, 120), publishConsent: z.boolean() });

export const profileSchema = (t: ErrorTexts) =>
  z.object({
    fullName: text(t, 160),
    dateOfBirth: z.string().min(1, t.date),
    phone: phone(t),
    countryCode: z.string().min(2, t.required),
    city: optionalText(t, 100),
    preferredLanguage: z.string().min(2, t.required),
    preferredCurrency: z.string().min(3, t.required),
    timeZone: z.string().min(1, t.required),
    emergencyContactName: text(t, 160),
    emergencyContactPhone: phone(t),
    emergencyContactRelation: text(t, 60),
    whatsappOptIn: z.boolean(),
  });
