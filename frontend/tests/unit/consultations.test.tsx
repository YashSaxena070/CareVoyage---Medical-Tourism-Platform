import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ConsultationCard } from "@/features/care/consultations";
import { Consultations } from "@/features/patient/consultations";
import { calendarFile } from "@/services/calendar";
import type { ConsultationView } from "@/types/api";
import { DICTIONARIES, account, backend, show } from "../render";

const t = DICTIONARIES.en.patient.consultations;
const soon = (days: number) => new Date(Date.UTC(2099, 0, 10 + days, 9)).toISOString();
const consultation = {
  id: "c1", caseId: "case1", inquiryId: "i1", reference: "INQ-1", treatmentName: "Total knee replacement", treatmentSlug: "total-knee-replacement", patientId: "p1", patientName: "Ana Test", hospitalName: "Test Hospital",
  hospitalSlug: "test-hospital", doctorId: "doc1", doctorName: "Dr. Test", status: "SCHEDULED", language: "en", interpreterRequired: false, noteToPatient: null, feeInr: 0, scheduledStart: soon(0), scheduledEnd: soon(0).replace("T09:00", "T09:30"),
  joinableFrom: soon(0), joinable: false, cancelReason: null, offeredSlots: [], assessment: null,
} as unknown as ConsultationView;

describe("a booked consultation", () => {
  it("can be moved by the patient, who tells the hospital what suits", async () => {
    const server = backend({ "GET /patient/consultations": [consultation], "GET /public/treatments": { items: [] }, "POST /patient/consultations/c1/other-times": consultation });
    const { user } = show(<Consultations />, { as: account() });
    await user.click(await screen.findByRole("button", { name: t.move }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent(t.moveText);
    await user.type(within(dialog).getByRole("textbox"), "Only after 17:00.");
    await user.click(within(dialog).getByRole("button", { name: DICTIONARIES.en.common.send }));
    await expect.poll(() => server.to("POST /patient/consultations/c1/other-times").map((c) => c.body)).toEqual([{ reason: "Only after 17:00." }]);
  });

  it("is moved by the hospital to one free time", async () => {
    const slot = (id: string, days: number, status: string) => ({ id, startsAt: soon(days), endsAt: soon(days), status });
    const server = backend({ "GET /hospital/doctors/doc1/slots": [slot("s1", 1, "AVAILABLE"), slot("s2", 2, "AVAILABLE"), slot("s3", 3, "BOOKED")], "POST /hospital/consultations/c1/reschedule": consultation });
    const { user } = show(<ConsultationCard c={consultation} area="hospital" />, { as: account("HOSPITAL_ADMIN") });
    await user.click(await screen.findByRole("button", { name: "Move to another time" }));
    const times = await screen.findAllByRole("radio");
    expect(times).toHaveLength(2);
    await user.click(times[0]);
    await user.click(times[1]);
    await user.type(screen.getByRole("textbox", { name: "Reason" }), "The doctor has an emergency.");
    await user.click(screen.getByRole("button", { name: "Move it" }));
    await expect.poll(() => server.to("POST /hospital/consultations/c1/reschedule").map((c) => c.body)).toEqual([{ slotId: "s2", reason: "The doctor has an emergency." }]);
  });
});

it("writes a calendar file without a word about the treatment", () => {
  const text = calendarFile({ id: "c1", start: "2026-12-30T09:00:00Z", end: "2026-12-30T09:30:00Z", title: "CareVoyage: Consultation, video", url: "https://carevoyage.example/patient/consultations" }, new Date("2026-12-25T10:00:00Z"));
  expect(text.split("\r\n")).toEqual(expect.arrayContaining(["DTSTART:20261230T090000Z", "DTEND:20261230T093000Z", "DTSTAMP:20261225T100000Z", "SUMMARY:CareVoyage: Consultation\\, video", "UID:c1@carevoyage"]));
  expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
  expect(text).not.toMatch(/knee|hospital/i);
});
