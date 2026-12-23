import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InquiryView } from "@/features/agency/inquiries";
import type { InquiryDetail } from "@/types/api";
import { account, backend, show } from "../render";

const inquiry = {
  summary: {
    id: "i1", reference: "IN-1", treatmentName: "Total knee replacement", treatmentSlug: "total-knee-replacement", status: "SUBMITTED", createdAt: "2026-12-23T08:00:00Z", updatedAt: "2026-12-23T08:00:00Z",
    patientId: "p1", patientName: "Ana Test", patientNumber: "CV-1", countryName: "United Kingdom", verificationStatus: "VERIFIED", coordinatorName: "Meera", hospitalCount: 0,
  },
  medicalHistory: null, preferredHospitalName: "Palmgrove Orthopaedic", preferredCity: null, preferredDate: null, preferredLanguage: "en", missingDocuments: [], agencyMessage: null, closedReason: null, documents: [], cases: [],
} as unknown as InquiryDetail;
const hospital = (id: string, name: string) => ({ id, name, city: "Kochi", languages: ["en"] });

/** The two lists arrive when the test says so. */
function open() {
  let hospitals = () => {};
  let papers = () => {};
  const server = backend({
    "GET /agency/inquiries/i1": inquiry,
    "GET /agency/quotations": { items: [], page: 0, size: 50, totalItems: 0, totalPages: 0 },
    "GET /public/hospitals": () => new Promise((done) => (hospitals = () => done({ items: [hospital("h1", "Palmgrove Orthopaedic"), hospital("h2", "Northlight")] }))),
    "GET /ai/patients/p1/missing-documents": () => new Promise((done) => (papers = () => done([{ inquiryId: "i1", reference: "IN-1", treatment: "Total knee replacement", missing: 1, items: [{ label: "X-ray of the knee", type: "XRAY", state: "MISSING", documentDate: null, maxAgeDays: null }] }]))),
    "POST /agency/inquiries/i1/propose-hospitals": {},
  });
  return { server, hospitalsArrive: () => hospitals(), papersArrive: () => papers(), ...show(<InquiryView id="i1" />, { as: account("AGENCY_COORDINATOR") }) };
}

describe("an inquiry", () => {
  it("offers hospitals only after the list is there, and starts with the wish of the patient", async () => {
    const { server, user, hospitalsArrive } = open();
    const suggest = await screen.findByRole("button", { name: "Suggest hospitals" });
    expect(suggest).toBeDisabled();
    hospitalsArrive();
    await waitFor(() => expect(suggest).toBeEnabled());
    await user.click(suggest);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("checkbox", { name: /Palmgrove/ })).toBeChecked();
    expect(within(dialog).getByRole("checkbox", { name: /Northlight/ })).not.toBeChecked();
    await user.click(within(dialog).getByRole("button", { name: "Ask the patient for permission" }));
    await waitFor(() => expect(server.to("POST /agency/inquiries/i1/propose-hospitals")).toHaveLength(1));
    expect(server.to("POST /agency/inquiries/i1/propose-hospitals")[0].body).toMatchObject({ hospitalIds: ["h1"] });
  });

  it("asks for exactly the documents that are missing", async () => {
    const { user, papersArrive } = open();
    const ask = await screen.findByRole("button", { name: "Ask for documents" });
    expect(ask).toBeDisabled();
    papersArrive();
    await waitFor(() => expect(ask).toBeEnabled());
    await user.click(ask);
    expect(await screen.findByRole("textbox", { name: "Documents" })).toHaveValue("X-ray of the knee");
  });
});
