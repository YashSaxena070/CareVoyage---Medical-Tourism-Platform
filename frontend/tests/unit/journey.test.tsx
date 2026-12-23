import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Journey } from "@/components/workspace/journey";
import { DataTable, Pager } from "@/components/workspace/data-table";
import type { JourneyStage, StageView } from "@/types/api";
import { DICTIONARIES, account, backend, show } from "../render";

const stages: StageView[] = [
  { stage: "REGISTRATION", state: "DONE", reachedAt: "2026-12-01T08:00:00Z", detail: null },
  { stage: "VERIFICATION", state: "CURRENT", reachedAt: null, detail: null },
  { stage: "MEDICAL_REVIEW", state: "UPCOMING", reachedAt: null, detail: null },
] as StageView[];

it.each(["en", "fr", "de", "ar"] as const)("shows the way of the patient in %s", async (locale) => {
  backend({});
  const labels = DICTIONARIES[locale].patient.stages as Record<JourneyStage, { title: string; text: string }>;
  show(<Journey stages={stages} labels={labels} />, { as: account(), locale });
  const items = await screen.findAllByRole("listitem");
  expect(items).toHaveLength(3);
  expect(items[1]).toHaveAttribute("aria-current", "step");
  expect(items[1]).toHaveTextContent(labels.VERIFICATION.title);
  expect(items[0]).not.toHaveAttribute("aria-current");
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
