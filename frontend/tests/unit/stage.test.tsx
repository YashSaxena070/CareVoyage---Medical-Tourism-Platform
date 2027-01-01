import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { HeartStage } from "@/features/organ/heart-stage";
import { SpecialtyStage } from "@/features/organ/specialty-stage";
import type { StageData } from "@/features/organ/stage-types";
import { TreatmentStage } from "@/features/organ/treatment-stage";
import { show } from "../render";

const heart = { model: "heart" as const, stay: "10 to 14 days" };
const data: StageData = {
  zone: "Europe/London",
  places: {
    heart: [{ key: "arteries", title: "Coronary arteries", text: "They bring blood to the heart muscle." }, { key: "valves", title: "Heart valves", text: "Four valves." }],
    dna: [],
  },
  specialties: [
    {
      slug: "cardiology", name: "Cardiology", short: "Cardiology", model: "heart", about: { text: "Care for the heart.", english: false },
      treatments: [
        { slug: "bypass", name: "Bypass surgery", summary: "New ways for the blood.", price: "£2,950 – £5,490", place: "arteries", ...heart },
        { slug: "valve", name: "Valve replacement", summary: "A new valve.", price: null, place: "valves", ...heart },
      ],
      doctors: [{ slug: "dr-test", name: "Dr. Test", headline: "Cardiologist", hospital: "Test Hospital, Kochi", next: "2026-12-26T04:00:00Z", demo: true }],
    },
    // Added by an administrator later: no translation, no model of its own, no treatments yet
    { slug: "new", name: "Sleep medicine", short: "Sleep medicine", model: "dna", about: { text: "Written in English.", english: true }, treatments: [], doctors: [] },
  ],
};

beforeEach(() => {
  // jsdom cannot draw: the still picture stays, as in browsers without WebGL
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal("fetch", vi.fn(async () => new Response()));
});

it("shows a specialty with its treatments, a labelled estimate and somebody to talk to", async () => {
  const { user } = show(<SpecialtyStage data={data} selected="cardiology" intro={<h1>Welcome</h1>} />);
  expect(screen.getByRole("heading", { level: 1, name: "Cardiology" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Coronary arteries" })).toBeVisible();
  expect(screen.getByText("£2,950 – £5,490").parentElement).toHaveTextContent("Market estimate, not a quotation");
  expect(screen.getByText("10 to 14 days")).toBeVisible();
  expect(screen.getByRole("link", { name: /Dr. Test/ })).toHaveAttribute("href", "/doctors/dr-test");
  expect(screen.getByText("26 Dec")).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Valve replacement" }));
  expect(screen.getByRole("heading", { name: "Heart valves" })).toBeVisible();
  expect(screen.getByRole("link", { name: "About this treatment" })).toHaveAttribute("href", "/treatments/valve");
  expect(screen.queryByText(/Market estimate/), "no price without a benchmark").toBeNull();
});

it("follows a place that somebody touches on the model", async () => {
  const { user } = show(<SpecialtyStage data={data} selected="cardiology" intro={<h1>Welcome</h1>} />);
  await user.click(screen.getByRole("button", { name: "Heart valves" }));
  expect(screen.getByRole("button", { name: "Valve replacement" })).toHaveAttribute("aria-pressed", "true");
});

it("copes with a specialty that has no texts, places or treatments yet", () => {
  show(<SpecialtyStage data={data} selected="new" intro={<h1>Welcome</h1>} />, { locale: "de" });
  expect(screen.getByRole("heading", { name: "Sleep medicine" })).toBeVisible();
  expect(screen.getByText("Written in English."), "readers switch to English for it").toHaveAttribute("lang", "en");
  expect(screen.getByRole("heading", { name: "Fachgebiet wählen" })).toBeVisible();
});

it("keeps the choice in the address on the page with all treatments", () => {
  show(<SpecialtyStage data={data} selected="cardiology" intro={<h1>Welcome</h1>} />);
  const list = screen.getByRole("list", { name: "Choose a specialty" });
  expect(within(list).getByRole("link", { name: "Cardiology" })).toHaveAttribute("aria-current", "true");
  expect(within(list).getByRole("link", { name: "Sleep medicine" })).toHaveAttribute("href", "/treatments?specialty=new");
  expect(screen.getByRole("heading", { level: 1, name: "Cardiology" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Welcome" })).toBeNull();
});

it("shows no price before somebody has chosen a specialty", () => {
  show(<SpecialtyStage data={data} intro={<h1>Welcome</h1>} />);
  expect(screen.getByRole("heading", { name: "Welcome" })).toBeVisible();
  expect(screen.queryByText("£2,950 – £5,490")).toBeNull();
});

it("starts the home page with a heart that can be stopped, and with nothing else around it", async () => {
  const { user } = show(<HeartStage><h1>Welcome</h1></HeartStage>);
  expect(screen.getByRole("heading", { level: 1, name: "Welcome" })).toBeVisible();
  expect(screen.queryAllByRole("link")).toEqual([]);
  expect(screen.getAllByRole("button")).toHaveLength(1);
  await user.click(screen.getByRole("button", { name: "Pause all movement" }));
  expect(document.documentElement).toHaveAttribute("data-calm");
  await user.click(screen.getByRole("button", { name: "Start movement again" }));
  expect(document.documentElement).not.toHaveAttribute("data-calm");
});

it("lights up the place of one treatment", async () => {
  const [specialty] = data.specialties;
  const { user } = show(
    <TreatmentStage treatment={specialty!.treatments[0]!} specialty={specialty!} places={data.places.heart!} doctors={specialty!.doctors} zone={data.zone} above={null}>
      <p>Details</p>
    </TreatmentStage>,
  );
  expect(screen.getByRole("heading", { level: 1, name: "Bypass surgery" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Coronary arteries" })).toHaveAttribute("aria-pressed", "true");
  await user.click(screen.getByRole("button", { name: "Heart valves" }));
  expect(screen.getByRole("heading", { name: "Heart valves" })).toBeVisible();
});
