import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Loaded } from "@/components/workspace/state";
import { VerificationView } from "@/features/agency/verifications";
import { useApi, useRefresh } from "@/hooks/use-api";
import type { VerificationDetail, VerificationStatus } from "@/types/api";
import { DICTIONARIES, account, backend, refuse, show } from "../render";

const t = DICTIONARIES.en.workspace.state;

function Patient() {
  const query = useApi<{ name: string }>("/agency/patients/p1");
  const refresh = useRefresh();
  return (
    <>
      <button onClick={() => void refresh()}>Reload</button>
      <Loaded query={query}>{(p) => <p>{p.name}</p>}</Loaded>
    </>
  );
}

describe("data on the screen", () => {
  const reload = async (status: number) => {
    let first = true;
    const { to } = backend({
      "GET /agency/patients/p1": () => {
        const answer = first ? { name: "Margaret Test" } : refuse(status, "REFUSED");
        first = false;
        return answer;
      },
    });
    const { user } = show(<Patient />, { as: account("AGENCY_COORDINATOR") });
    await screen.findByText("Margaret Test");
    await user.click(screen.getByRole("button", { name: "Reload" }));
    await waitFor(() => expect(to("GET /agency/patients/p1")).toHaveLength(2));
  };

  it.each([403, 404])("disappears when access has ended (%i)", async (status) => {
    await reload(status);
    expect(await screen.findByText(t.missing)).toBeInTheDocument();
    expect(screen.queryByText("Margaret Test")).not.toBeInTheDocument();
  });

  it("stays when the server only has a problem", async () => {
    await reload(500);
    expect(screen.getByText("Margaret Test")).toBeInTheDocument();
  });
});

describe("an identity check", () => {
  const detail = (status: VerificationStatus): VerificationDetail => ({
    summary: {
      id: "v1", patientId: "p1", patientName: "Margaret Test", patientNumber: "CV-1", countryName: "United Kingdom", status, submittedAt: "2026-12-01T08:00:00Z", attempt: 1,
      reviewerName: "Meera Test", documentCount: 1,
    },
    email: "margaret@test.example", phone: "+44 7700 900100", dateOfBirth: "1961-04-12", rejectionReason: null, resubmissionInstructions: null, missingDocuments: [], history: [],
    documents: [
      {
        id: "d1", category: "IDENTITY", type: "PASSPORT", filename: "passport.png", contentType: "image/png", sizeBytes: 900, reportDate: null, uploadedAt: "2026-12-01T08:00:00Z",
        uploadedBy: null, uploadedByPatient: true, retentionUntil: null, reviewStatus: "PENDING", reviewReason: null, reviewedAt: null, replaced: false, pageCount: null,
      },
    ],
  });

  const approve = async (mine: boolean) => {
    let status: VerificationStatus = "UNDER_REVIEW";
    backend({
      "GET /agency/verifications/v1": () => (status === "VERIFIED" && !mine ? refuse(403, "FORBIDDEN") : detail(status)),
      "POST /agency/verifications/v1/approve": () => {
        status = "VERIFIED";
        return detail(status);
      },
    });
    const { user } = show(<VerificationView id="v1" />, { as: account("AGENCY_COORDINATOR") });
    await user.click(await screen.findByRole("button", { name: "Confirm the identity" }));
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    await screen.findByText(/The identity is confirmed\. A coordinator is assigned/);
    expect(screen.queryByRole("button", { name: "Confirm the identity" })).not.toBeInTheDocument();
  };

  it("shows the result and closes the documents when a colleague looks after the patient", async () => {
    await approve(false);
    expect(screen.queryByText("passport.png")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Open the patient" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Next identity check" })).toHaveAttribute("href", "/coordinator/verifications?status=PENDING");
  });

  it("stays open for the coordinator of the patient", async () => {
    await approve(true);
    expect(screen.getByText("passport.png")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the patient" })).toHaveAttribute("href", "/coordinator/patients/p1");
  });
});
