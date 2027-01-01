import { z } from "zod";
import { dayIn, fromLocalInput } from "@/lib/time";
import { INDIA, optionalText, phone, position, text, wholeNumber, type ErrorTexts } from "./common";
import { amountOf, lines, plain, rupees } from "./staff";

const day = (t: ErrorTexts) => z.string().min(1, t.required);
const optionalDay = z.string().transform((v) => v || null);
/** An empty field means that nothing was entered. */
const orNull = (t: ErrorTexts, max: number) => optionalText(t, max).transform((v) => v || null);
const choice = (message: string) => z.string().min(1, message);
const optionalChoice = z.string().transform((v) => v || null);

/** A moment typed as a clock shows it. In travel that is always the clock in India. */
export const moment = (t: ErrorTexts, timeZone: string) =>
  z
    .string()
    .min(1, t.required)
    .transform((v) => fromLocalInput(v, timeZone));
const optionalMoment = (timeZone: string) => z.string().transform((v) => fromLocalInput(v, timeZone) || null);

const optionalNumber = (message: string, max: number) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+(\.\d{1,2})?$/.test(plain(v)) && amountOf(v) <= max), message)
    .transform((v) => (v === "" ? null : amountOf(v)));

export const taskSchema = (t: ErrorTexts, timeZone: string) =>
  z.object({
    patientId: optionalChoice,
    assigneeId: optionalChoice,
    type: z.string(),
    title: text(t, 200),
    detail: orNull(t, 1000),
    priority: z.string(),
    dueAt: optionalMoment(timeZone),
  });

export const journeySchema = (t: ErrorTexts) =>
  z
    .object({ stage: z.string(), status: z.string(), expectedArrivalDate: optionalDay, expectedDepartureDate: optionalDay, reason: text(t, 300) })
    .refine((v) => !v.expectedArrivalDate || !v.expectedDepartureDate || v.expectedDepartureDate >= v.expectedArrivalDate, { path: ["expectedDepartureDate"], message: "The departure must be after the arrival." })
    // The last step and the end of the journey are the same thing
    .transform((v) => ({ ...v, status: v.stage === "COMPLETED" ? "COMPLETED" : v.status }));
export const contactSchema = (t: ErrorTexts, timeZone: string) =>
  z.object({
    channel: z.string(),
    fromPatient: z.string().transform((v) => v === "true"),
    contactedAt: optionalMoment(timeZone).refine((v) => !v || Date.parse(v) <= Date.now(), "Choose a time in the past."),
    summary: text(t, 2000),
  });

export const noteSchema = (t: ErrorTexts) => z.object({ body: text(t, 4000) });
export const assignSchema = (t: ErrorTexts) => z.object({ coordinatorId: choice("Choose a coordinator."), reason: text(t, 400) });
export const leadSchema = (t: ErrorTexts) => z.object({ status: z.string(), staffNote: orNull(t, 1000) });
export const draftSchema = (t: ErrorTexts) => z.object({ purpose: z.string(), note: orNull(t, 600), language: optionalChoice });

export const documentsSchema = (t: ErrorTexts) => z.object({ missingDocuments: lines(t, { count: 15, length: 160, min: 1 }), message: text(t, 1000) });
export const resubmissionSchema = (t: ErrorTexts) => z.object({ instructions: text(t, 1000), missingDocuments: lines(t, { count: 10, length: 120 }) });
export const hospitalsSchema = (t: ErrorTexts) =>
  z.object({ hospitalIds: z.array(z.string()).min(1, "Choose at least one hospital.").max(5, "Suggest up to five hospitals."), message: orNull(t, 1000) });

export const planSchema = (t: ErrorTexts) =>
  z
    .object({
      arrivalDate: optionalDay,
      departureDate: optionalDay,
      destinationCity: orNull(t, 80),
      companions: wholeNumber(t, 0, 10),
      status: z.string(),
      note: orNull(t, 1000),
    })
    .refine((v) => !v.arrivalDate || !v.departureDate || v.departureDate > v.arrivalDate, { path: ["departureDate"], message: "The departure must be after the arrival." });

export const serviceSchema = (t: ErrorTexts) =>
  z.object({
    type: z.string(),
    status: z.string(),
    title: text(t, 200),
    detail: orNull(t, 1000),
    providerName: orNull(t, 160),
    confirmationCode: orNull(t, 80),
    startsAt: optionalMoment(INDIA),
    endsAt: optionalMoment(INDIA),
    fromPlace: orNull(t, 160),
    toPlace: orNull(t, 160),
    amountInr: rupees(t),
    partnerId: optionalChoice,
    flightNumber: orNull(t, 20),
    documentId: optionalChoice,
  });

export const transportSchema = (t: ErrorTexts) =>
  z.object({
    type: z.string(),
    status: z.string(),
    pickupAt: moment(t, INDIA),
    pickupPlace: text(t, 200),
    dropPlace: text(t, 200),
    flightNumber: orNull(t, 20),
    passengers: wholeNumber(t, 1, 12),
    wheelchair: z.boolean(),
    driverName: orNull(t, 160),
    driverPhone: orNull(t, 32),
    vehicle: orNull(t, 120),
    amountInr: rupees(t),
    partnerId: optionalChoice,
    position,
  });

export const stayBookingSchema = (t: ErrorTexts) =>
  z
    .object({
      accommodationId: choice("Choose a place to stay."),
      status: z.string(),
      checkIn: day(t),
      checkOut: day(t),
      guests: wholeNumber(t, 1, 12),
      attendant: z.boolean(),
      nightlyRateInr: optionalNumber("Enter an amount in rupees.", 1_000_000),
      confirmationCode: orNull(t, 80),
      partnerId: optionalChoice,
      roomType: orNull(t, 60),
    })
    .refine((v) => v.checkOut > v.checkIn, { path: ["checkOut"], message: "The check-out must be after the check-in." });

export const accommodationSchema = (t: ErrorTexts) =>
  z.object({
    name: text(t, 180),
    type: z.string(),
    city: text(t, 80),
    address: text(t, 300),
    nearHospitalId: optionalChoice,
    distanceKm: optionalNumber("Enter a distance in kilometres.", 999),
    nightlyRateInr: rupees(t, 1),
    maxGuests: wholeNumber(t, 1, 12),
    amenities: lines(t, { count: 20, length: 60 }),
    wheelchairAccessible: z.boolean(),
    active: z.boolean(),
    position,
  });

export const invoiceSchema = (t: ErrorTexts) =>
  z
    .object({
      patientId: choice("Choose a patient."),
      type: z.string(),
      hospitalId: optionalChoice,
      dueDate: day(t).refine((v) => v >= dayIn(INDIA), "Choose today or a later day."),
      taxPercent: optionalNumber("Enter a rate between 0 and 50.", 50),
      note: orNull(t, 600),
      items: z
        .array(z.object({ description: text(t, 300), quantity: wholeNumber(t, 1, 1000), unitAmountInr: rupees(t) }))
        .min(1, "Add at least one line.")
        .max(40, "Use up to 40 lines."),
    })
    .refine((v) => v.type !== "HOSPITAL" || v.hospitalId, { path: ["hospitalId"], message: "Choose the hospital that charges this amount." });

const upTo = (t: ErrorTexts, max: number) => rupees(t, 1).refine((v) => v <= max, `At most ${new Intl.NumberFormat("en-IN").format(max)} rupees are possible.`);

export const receivedSchema = (t: ErrorTexts, outstanding: number) =>
  z.object({ amountInr: upTo(t, outstanding), method: text(t, 40), receivedOn: day(t).refine((v) => v <= dayIn(INDIA), "Choose today or an earlier day.") });

export const refundSchema = (t: ErrorTexts, available: number) => z.object({ amountInr: upTo(t, available), reason: text(t, 600) });

export const driverSchema = (t: ErrorTexts) => z.object({ driverName: text(t, 160), driverPhone: phone(t), vehicle: text(t, 120) });
export const bookingStatusSchema = (t: ErrorTexts) =>
  z
    .object({ status: z.string(), confirmationCode: orNull(t, 80), note: orNull(t, 400) })
    .refine((v) => v.status !== "CANCELLED" || !!v.note, { path: ["note"], error: t.required });

