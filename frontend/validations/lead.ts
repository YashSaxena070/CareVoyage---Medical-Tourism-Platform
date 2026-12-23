import { z } from "zod";
import { PHONE, accepted, email, text, type ErrorTexts } from "./common";

export const leadSchema = (t: ErrorTexts) =>
  z.object({
    fullName: text(t, 160),
    email: email(t),
    phone: z.string().trim().refine((v) => v === "" || PHONE.test(v), t.phone),
    countryCode: z.string(),
    treatmentSlug: z.string(),
    preferredLanguage: z.enum(["en", "fr", "de", "ar"]),
    message: text(t, 2000, 10),
    privacyAccepted: accepted(t),
    website: z.string(),
  });
export type LeadValues = z.infer<ReturnType<typeof leadSchema>>;
