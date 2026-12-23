import { z } from "zod";
import type { Dictionary } from "@/i18n/en";
import { PHONE, accepted, email, phone, text, type ErrorTexts } from "./common";

type AuthTexts = Dictionary["auth"];

export const isStrong = (password: string) => password.length >= 10 && password.length <= 128 && /\p{L}/u.test(password) && /\d/.test(password);
const password = (t: ErrorTexts, a: AuthTexts) => z.string().min(1, t.required).refine(isStrong, a.register.passwordWeak);
const code = (t: ErrorTexts, a: AuthTexts) => z.string().trim().min(1, t.required).regex(/^\d{6}$/, a.verify.codeInvalid);

export const signInSchema = (t: ErrorTexts) => z.object({ email: email(t), password: z.string().min(1, t.required).max(128) });
export const secondStepSchema = (t: ErrorTexts) => z.object({ code: text(t, 20) });
export const appCodeSchema = (t: ErrorTexts, a: AuthTexts) => z.object({ code: code(t, a) });
export const emailSchema = (t: ErrorTexts) => z.object({ email: email(t) });
export const verifySchema = (t: ErrorTexts, a: AuthTexts) => z.object({ email: email(t), code: code(t, a) });
export const resetSchema = (t: ErrorTexts, a: AuthTexts) => z.object({ email: email(t), code: code(t, a), newPassword: password(t, a) });
export const changePasswordSchema = (t: ErrorTexts, a: AuthTexts) => z.object({ currentPassword: z.string().min(1, t.required).max(128), newPassword: password(t, a) });

/** The latest birthday of somebody who is 18 today. */
export const adultSince = (now = new Date()) => {
  const day = new Date(Date.UTC(now.getFullYear() - 18, now.getMonth(), now.getDate()));
  return day.toISOString().slice(0, 10);
};

export const registerSchema = (t: ErrorTexts, a: AuthTexts) =>
  z.object({
    email: email(t),
    password: password(t, a),
    fullName: text(t, 160),
    phone: phone(t),
    countryCode: z.string().min(2, t.required),
    preferredLanguage: z.enum(["en", "fr", "de", "ar"]),
    dateOfBirth: z
      .string()
      .min(1, t.date)
      .refine((v) => v > "1900-01-01" && v <= adultSince(), a.register.birthAdult),
    emergencyContactName: text(t, 160),
    emergencyContactPhone: z.string().trim().min(1, t.required).regex(PHONE, t.phone),
    emergencyContactRelation: text(t, 60),
    acceptTerms: accepted(t),
    acceptPrivacy: accepted(t),
    whatsappOptIn: z.boolean(),
  });
export type RegisterValues = z.infer<ReturnType<typeof registerSchema>>;

export const REGISTER_STEPS: (keyof RegisterValues)[][] = [
  ["email", "password"],
  ["fullName", "phone", "countryCode", "preferredLanguage", "dateOfBirth"],
  ["emergencyContactName", "emergencyContactPhone", "emergencyContactRelation", "acceptTerms", "acceptPrivacy", "whatsappOptIn"],
];
