import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QuotationDetail } from "@/features/patient/quotations";
import type { Locale } from "@/i18n/config";
import type { QuotationView } from "@/types/api";
import { DICTIONARIES, account, backend, router, show } from "../render";

const quotation = {
  id: "q1", reference: "CQ-1", caseId: "c1", inquiryId: "n1", inquiryReference: "IN-1", treatmentName: "Total knee replacement", treatmentSlug: "total-knee-replacement", patientId: "p1", patientName: "Ana Test", patientNumber: "CV-1",
  hospitalName: "Palmgrove Orthopaedic", hospitalSlug: "palmgrove-orthopaedic-kochi", hospitalCity: "Kochi", doctorName: "Dr Test", status: "SENT", provisional: true, title: "Knee replacement, left side",
  totalInr: 252002.5, total: 2116.82, rate: { currency: "GBP", rate: 0.0084, provider: "Test rates", takenAt: "2026-12-23T08:00:00Z" }, estimatedStayDays: 5, estimatedRecoveryDays: 14, exclusions: ["Flights"], terms: "Payable before admission.",
  validUntil: "2027-01-31", hospitalConfirmedAt: null, doctorConfirmedAt: null, sentAt: "2026-12-23T08:00:00Z", respondedAt: null, responseNote: null, createdAt: "2026-12-23T08:00:00Z",
  items: [
    { category: "PROCEDURE", categoryLabel: "Procedure", description: "Knee replacement", quantity: 1, unitAmountInr: 240002.5, amountInr: 240002.5, amount: 2016.02, estimate: false },
    { category: "MEDICATION", categoryLabel: "Medication", description: "Medicines in hospital", quantity: 1, unitAmountInr: 12000, amountInr: 12000, amount: 100.8, estimate: true },
  ],
} as unknown as QuotationView;

const open = (patch: Partial<QuotationView> = {}, locale: Locale = "en") => {
  const server = backend({ "GET /quotations/q1": { ...quotation, ...patch }, "POST /patient/quotations/q1/accept": {}, "POST /patient/quotations/q1/decline": {} });
  return { server, ...show(<QuotationDetail id="q1" />, { as: account(), locale }) };
};
const { quotations: t } = DICTIONARIES.en.patient;
const { sheet } = DICTIONARIES.en.workspace;

describe("a quotation", () => {
  it("is provisional and cannot be accepted until the hospital and the doctor confirmed it", async () => {
    open();
    expect(await screen.findAllByText(sheet.provisional)).not.toHaveLength(0);
    expect(screen.getByText(t.acceptLater)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t.accept })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.decline })).toBeInTheDocument();
  });

  it("shows rupees first, the conversion with its source, and marks estimates", async () => {
    open();
    const table = await screen.findByRole("table");
    expect(within(table).getByRole("row", { name: /Knee replacement/ })).toHaveTextContent("₹2,40,002.50");
    expect(within(table).getAllByText(sheet.estimate)).toHaveLength(1);
    const text = document.body.textContent ?? "";
    expect(text.indexOf("₹2,52,002.50")).toBeLessThan(text.indexOf("£2,116.82"));
    expect(text).toContain("Test rates");
  });

  it("is accepted only after a second look", async () => {
    const { user, server } = open({ provisional: false, hospitalConfirmedAt: "2026-12-23T09:00:00Z", doctorConfirmedAt: "2026-12-23T10:00:00Z" });
    await user.click(await screen.findByRole("button", { name: t.accept }));
    const question = await screen.findByRole("alertdialog");
    expect(question).toHaveTextContent("Palmgrove Orthopaedic");
    expect(server.to("POST /patient/quotations/q1/accept")).toHaveLength(0);
    await user.click(within(question).getByRole("button", { name: t.accept }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/patient"));
    expect(server.to("POST /patient/quotations/q1/accept")).toHaveLength(1);
  });

  it("asks for a reason when it is declined", async () => {
    const { user, server } = open();
    await user.click(await screen.findByRole("button", { name: t.decline }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: t.decline }));
    expect(await within(dialog).findByText(DICTIONARIES.en.common.errors.required)).toBeInTheDocument();
    await user.type(within(dialog).getByRole("textbox"), "Too far from the airport");
    await user.click(within(dialog).getByRole("button", { name: t.decline }));
    await waitFor(() => expect(server.to("POST /patient/quotations/q1/decline")[0]?.body).toEqual({ reason: "Too far from the airport" }));
  });

  it.each(["fr", "de", "ar"] as const)("says in %s that it is provisional", async (locale) => {
    open({}, locale);
    expect(await screen.findAllByText(DICTIONARIES[locale].workspace.sheet.provisional)).not.toHaveLength(0);
  });
});
