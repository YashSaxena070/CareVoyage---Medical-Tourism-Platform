import { screen, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import { CostBars } from "@/features/compare/cost-bars";
import { JourneyPlanner } from "@/features/compare/journey-planner";
import { partsOf } from "@/features/compare/parts";
import { LOCALES } from "@/i18n/config";
import type { Comparison, CostLine, CostRange, PriceEvidence } from "@/types/api";
import { DICTIONARIES, backend, reply, show } from "../render";

const range = (min: number, max: number): CostRange => ({ min, max, minInr: min * 100, maxInr: max * 100 });
const source: PriceEvidence = { kind: "MARKET_BENCHMARK", sourceName: "Tariffs (test)", sourceUrl: null, reliability: "LOW", lastVerifiedOn: "2026-12-01", notes: null, demo: false };
const line = (code: string, min: number, max: number): CostLine => ({ code, label: code, detail: null, minCount: 2, maxCount: 2, range: range(min, max) });

const complete: Comparison = {
  treatmentSlug: "total-knee-replacement",
  treatmentName: "Total knee replacement",
  country: { code: "GB", name: "United Kingdom", currency: "GBP", language: "en", phoneCode: "+44", timeZone: "Europe/London", sourceMarket: true },
  rate: { currency: "GBP", rate: 0.01, provider: "test", fetchedAt: "2026-12-23T08:00:00Z", live: true },
  travellers: 2,
  home: range(13000, 18000),
  homeEvidence: source,
  indiaTreatment: range(2800, 4800),
  indiaEvidence: source,
  travelEvidence: { ...source, kind: "TRAVEL_ESTIMATE" },
  extras: [line("FLIGHTS", 1200, 1800), line("VISA", 160, 160), line("STAY", 420, 1470), line("AGENCY_FEE", 250, 350)],
  indiaTotal: range(4830, 8580),
  savings: { likely: true, typical: 8795, typicalPercent: 57, low: 4420, high: 13170, typicalInr: 879500, lowInr: 442000, highInr: 1317000 },
  hospitals: [],
  stayMinDays: 14,
  stayMaxDays: 21,
  disclaimer: "",
};
/** The agency has entered no travel costs for this country. */
const withoutTravel: Comparison = { ...complete, travelEvidence: null, extras: [line("AGENCY_FEE", 250, 350)], indiaTotal: range(3050, 5150), savings: null };
const withoutIndia: Comparison = { ...withoutTravel, indiaTreatment: null, indiaEvidence: null, extras: [], indiaTotal: null };

const planner = (initial: Comparison | null, locale: (typeof LOCALES)[number] = "en") =>
  show(
    <JourneyPlanner
      title="Title"
      text="Text"
      treatments={[{ value: "total-knee-replacement", label: "Knee" }]}
      countries={[{ code: "GB", currency: "GBP" }, { code: "IE", currency: "EUR" }]}
      currencies={["GBP", "USD", "EUR"]}
      input={{ treatment: "total-knee-replacement", country: "GB", currency: "GBP", companions: 1 }}
      initial={initial}
    />,
    { locale },
  );

it.each(LOCALES)("names a total without the journey honestly in %s", (locale) => {
  const t = DICTIONARIES[locale].planner;
  planner(withoutTravel, locale);
  expect(screen.getByText(t.part)).toBeInTheDocument();
  expect(screen.getByText(t.noTravel)).toBeInTheDocument();
  expect(screen.queryByText(t.total)).not.toBeInTheDocument();
  expect(screen.queryByText(t.lines.FLIGHTS)).not.toBeInTheDocument();
  // The price at home is known. Only the comparison is missing
  expect(screen.queryByText(t.noHome)).not.toBeInTheDocument();
});

it("calls a complete total complete and names the difference", () => {
  const t = DICTIONARIES.en.planner;
  planner(complete);
  expect(screen.getByText(t.total)).toBeInTheDocument();
  expect(screen.queryByText(t.part)).not.toBeInTheDocument();
  expect(screen.getByText(/^Typically about .* less$/)).toBeInTheDocument();
});

it("tells an unknown price from a failed request", async () => {
  const t = DICTIONARIES.en.planner;
  backend({ "GET /public/compare": reply(503) });
  const { user } = planner(withoutIndia);
  expect(screen.getByText(t.noIndia)).toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText(t.companions), "2");
  await waitFor(() => expect(screen.getByText(t.failed)).toBeInTheDocument());
  expect(screen.queryByText(t.noIndia)).not.toBeInTheDocument();
});

it("asks again when somebody chooses another country", async () => {
  const t = DICTIONARIES.en.planner;
  const { to } = backend({ "GET /public/compare": { ...withoutTravel, country: { ...complete.country, code: "IE", name: "Ireland", currency: "EUR" } } });
  const { user } = planner(complete);
  await user.selectOptions(screen.getByLabelText(t.country), "IE");
  expect(await screen.findByText(t.noTravel)).toBeInTheDocument();
  expect(Object.fromEntries(to("GET /public/compare")[0].query)).toEqual({ treatment: "total-knee-replacement", country: "IE", currency: "EUR", companions: "1" });
});

it("shows the parts of the journey as one bar", () => {
  const t = DICTIONARIES.en;
  show(<CostBars home={complete.home} homeLabel="In the United Kingdom" indiaLabel={t.compare.inIndia} parts={partsOf(complete)} currency="GBP" />);
  expect(screen.getByText(t.compare.inIndia)).toBeInTheDocument();
  const parts = screen.getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? "");
  expect(parts).toHaveLength(6);
  expect(parts[1]).toContain(t.planner.lines.TREATMENT);
  expect(parts[5]).toContain(t.planner.lines.AGENCY_FEE);
});
