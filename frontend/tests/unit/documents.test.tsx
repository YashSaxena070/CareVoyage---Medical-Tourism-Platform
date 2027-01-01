import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PatientView } from "@/features/agency/patient";
import { Documents } from "@/features/patient/documents";
import type { DocumentView } from "@/types/api";
import { DICTIONARIES, account, backend, show } from "../render";

const file = DICTIONARIES.en.workspace.file;
const t = DICTIONARIES.en.patient.documents;
const document = (patch: Partial<DocumentView>): DocumentView => ({
  id: "d1", category: "MEDICAL", type: "MEDICAL_REPORT", filename: "report.pdf", contentType: "application/pdf", sizeBytes: 900, reportDate: null, uploadedAt: "2026-12-01T08:00:00Z", uploadedBy: null,
  uploadedByPatient: true, retentionUntil: null, reviewStatus: "PENDING", reviewReason: null, reviewedAt: null, replaced: false, pageCount: 3, ...patch,
});

describe("documents of a patient", () => {
  it("say what the agency decided and take a better version only where one is needed", async () => {
    backend({
      "GET /patient/documents": [
        document({}),
        document({ id: "d2", filename: "accepted.pdf", reviewStatus: "APPROVED" }),
        document({ id: "d3", filename: "blurred.jpg", reviewStatus: "REJECTED", reviewReason: "The second page cannot be read." }),
        document({ id: "d4", filename: "old.jpg", reviewStatus: "REJECTED", reviewReason: "Cut off.", replaced: true }),
      ],
    });
    const { user } = show(<Documents />, { as: account() });
    const row = async (name: string) => (await screen.findByText(name)).closest("li")!;
    expect(await row("report.pdf")).toHaveTextContent(file.review.PENDING);
    expect(await row("report.pdf")).toHaveTextContent("Pages: 3");
    expect(await row("accepted.pdf")).toHaveTextContent(file.review.APPROVED);
    expect(await row("blurred.jpg")).toHaveTextContent("The second page cannot be read.");
    expect(await row("old.jpg")).toHaveTextContent(file.replaced);
    const again = screen.getAllByRole("button", { name: new RegExp(`^${t.replace}`) });
    expect(again).toHaveLength(1);
    await user.click(again[0]);
    expect(await screen.findByRole("dialog")).toHaveTextContent("blurred.jpg");
  });
});

describe("documents in the agency", () => {
  it("are accepted or sent back with words the patient can use", async () => {
    window.history.replaceState(null, "", "/coordinator/patients/p1?tab=documents");
    const server = backend({
      "GET /agency/patients/p1": { profile: { fullName: "Ana Test", patientNumber: "CV-1", countryName: "France" }, summary: {}, assignments: [], aiConsent: false },
      "GET /agency/patients/p1/documents": [document({}), document({ id: "d2", filename: "passport.png", category: "IDENTITY", type: "PASSPORT" }), document({ id: "d3", filename: "visa.pdf", category: "TRAVEL", type: "VISA_DOCUMENT", uploadedByPatient: false })],
      "GET /ai/patients/p1/missing-documents": [],
      "POST /agency/documents/d1/review": document({ reviewStatus: "REJECTED" }),
    });
    const { user } = show(<PatientView id="p1" />, { as: account("AGENCY_COORDINATOR") });
    expect(await screen.findAllByRole("button", { name: /^Accept / }), "identity papers and papers of the agency are not decided here").toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Send back: report.pdf" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByRole("textbox"), "Please scan every page.");
    await user.click(within(dialog).getByRole("button", { name: "Send back" }));
    await expect.poll(() => server.to("POST /agency/documents/d1/review").map((c) => c.body)).toEqual([{ status: "REJECTED", reason: "Please scan every page." }]);
    window.history.replaceState(null, "", "/");
  });
});
