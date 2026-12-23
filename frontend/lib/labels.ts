import type { Locale } from "@/i18n/config";
import { languageName, words } from "./format";

const SPECIAL: Record<string, string> = {
  NATIONAL_ID: "National ID card",
  LAB_REPORT: "Laboratory report",
  SIM_CARD: "SIM card",
  VISA: "Visa support",
  TOURISM: "Tour",
  STAY: "Accommodation",
  AGENCY_SERVICE: "Agency service",
  IN_APP: "In the app",
  WHATSAPP: "WhatsApp",
  MFA_REQUIRED: "Second step needed",
  PENDING_EMAIL: "Email not confirmed",
  RAZORPAY: "Razorpay",
  NO_SHOW: "Patient did not come",
  WITH_HOSPITAL: "With the hospital",
  AWAITING_CONSENT: "Waiting for consent",
  READY_TO_FORWARD: "Ready to forward",
  FURTHER_TESTS_REQUIRED: "Further tests needed",
  RESUBMISSION_REQUIRED: "New documents needed",
  AGENCY_ESTIMATE: "Agency estimate",
  CALL: "Phone call",
};

/** Languages in which a consultation can be held, if necessary with an interpreter. */
export const CONSULTATION_LANGUAGES = ["en", "ar", "fr", "de", "es", "hi", "ur", "ru", "sw"];
/** Languages that doctors, hospitals and coordinators speak. */
export const SPOKEN_LANGUAGES = [...CONSULTATION_LANGUAGES, "bn", "gu", "kn", "ml", "mr", "pa", "ta", "te"];
export const languageOptions = (codes: readonly string[], locale?: Locale) => codes.map((value) => ({ value, label: languageName(value, locale) }));

/** Staff read English. Codes turn into words, and a few get better ones. */
export const staffLabel = (code: string) => SPECIAL[code] ?? words(code);
export const staffOptions = (codes: readonly string[]) => codes.map((value) => ({ value, label: staffLabel(value) }));
