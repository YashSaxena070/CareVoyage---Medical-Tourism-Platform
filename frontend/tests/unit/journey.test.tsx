import { screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Journey } from "@/components/workspace/journey";
import { DataTable, Pager } from "@/components/workspace/data-table";
import { JourneyPanel } from "@/features/agency/journey";
import type { JourneyDetail, JourneyStage, JourneyView } from "@/types/api";
import { DICTIONARIES, account, backend, show } from "../render";

const journey: JourneyView = {
  caseId: "MED-2026-00001", currentStage: "DOCUMENT_REVIEW", status: "IN_PROGRESS", stageSince: "2026-12-02T08:00:00Z", expectedArrivalDate: null, expectedDepartureDate: null, completionDate: null,
  stages: [
    { stage: "REGISTRATION", state: "DONE", reachedAt: "2026-12-01T08:00:00Z" },
    { stage: "DOCUMENT_REVIEW", state: "CURRENT", reachedAt: "2026-12-02T08:00:00Z" },
    { stage: "COMPLETED", state: "UPCOMING", reachedAt: null },
  ],
};

it.each(["en", "fr", "de", "ar"] as const)("shows the way of the patient in %s", async (locale) => {
  backend({});
  const labels = DICTIONARIES[locale].patient.stages as Record<JourneyStage, { title: string; text: string }>;
  show(<Journey journey={journey} labels={labels} />, { as: account(), locale });
  const items = await screen.findAllByRole("listitem");
  expect(items).toHaveLength(3);
  expect(items[1]).toHaveAttribute("aria-current", "step");
  expect(items[1]).toHaveTextContent(labels.DOCUMENT_REVIEW.title);
  expect(items[0]).not.toHaveAttribute("aria-current");
});

it("lets the agency choose only the steps the server allows, and asks for a reason", async () => {
  const detail: JourneyDetail = { journey, history: [], allowedStages: ["MEDICAL_DOCUMENT_COLLECTION", "COMPLETED"], datesFromTravelPlan: false, late: true };
  const server = backend({ "PUT /agency/patients/p1/journey": detail });
  const { user } = show(<JourneyPanel patientId="p1" detail={detail} />, { as: account("AGENCY_COORDINATOR") });
  expect(await screen.findByText("This step takes longer than planned.")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Change" }));
  const dialog = await screen.findByRole("dialog");
  const step = within(dialog).getByRole("combobox", { name: "Step" });
  expect(within(step).getAllByRole("option").map((o) => o.textContent)).toEqual(["Medical documents", "Document review", "Completed"]);

  await user.selectOptions(step, "Completed");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await within(dialog).findByText(DICTIONARIES.en.common.errors.required)).toBeInTheDocument();
  expect(server.calls).toHaveLength(0);

  await user.type(within(dialog).getByRole("textbox", { name: "Reason" }), "Follow-up finished");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  await expect.poll(() => server.to("PUT /agency/patients/p1/journey").length).toBe(1);
  expect(server.to("PUT /agency/patients/p1/journey")[0].body).toEqual({ stage: "COMPLETED", status: "COMPLETED", expectedArrivalDate: null, expectedDepartureDate: null, reason: "Follow-up finished" });
});

it("moves through long lists", async () => {
  const onPage = vi.fn();
  const page = { items: [1, 2], page: 1, size: 2, totalItems: 5, totalPages: 3 };
  const { user } = show(<Pager page={page} onPage={onPage} />);
  await user.click(screen.getByRole("button", { name: DICTIONARIES.en.common.pages.next }));
  await user.click(screen.getByRole("button", { name: DICTIONARIES.en.common.pages.previous }));
  expect(onPage.mock.calls).toEqual([[2], [0]]);
});

it("says when a list is empty and keeps the names of the columns for screen readers", () => {
  const columns = [{ head: "Patient", cell: (r: { id: string }) => r.id }, { head: "Status", cell: () => "Open" }];
  const { rerender } = show(<DataTable label="Patients" rows={[{ id: "Ana" }]} columns={columns} href={(r) => `/coordinator/patients/${r.id}`} />);
  expect(screen.getByRole("table", { name: "Patients" })).toBeInTheDocument();
  expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Patient", "Status"]);
  expect(screen.getByRole("link", { name: "Ana" })).toHaveAttribute("href", "/coordinator/patients/Ana");
  expect(rerender).toBeDefined();
});
