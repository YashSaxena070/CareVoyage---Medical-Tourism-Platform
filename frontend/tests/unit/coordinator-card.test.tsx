import { screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { CoordinatorCard } from "@/features/patient/coordinator-card";
import { DICTIONARIES, account, backend, show } from "../render";

const t = DICTIONARIES.en.patient.overview;
const card = { fullName: "Meera Test", languages: ["en", "hi"], available: true, since: "2026-12-01T08:00:00Z", supportEmail: "care@carevoyage.example", supportPhone: "+91 00000 00000" };

it("introduces the coordinator", async () => {
  backend({ "GET /patient/coordinator": card });
  show(<CoordinatorCard writeLink />, { as: account() });
  expect(await screen.findByText("Meera Test")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: card.supportPhone })).toHaveAttribute("href", "tel:+910000000000");
});

it("helps new patients who have no coordinator yet", async () => {
  backend({ "GET /patient/coordinator": { ...card, fullName: null, languages: [], available: false, since: null } });
  show(<CoordinatorCard writeLink />, { as: account() });
  expect(await screen.findByText(t.coordinatorNone)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: card.supportEmail })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: t.write })).toHaveAttribute("href", "/patient/messages");
});
