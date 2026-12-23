import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Benchmarks } from "@/features/admin/benchmarks";
import type { CountryView, TravelCostView } from "@/types/api";
import { benchmarkSchema, travelCostSchema } from "@/validations/admin";
import { DICTIONARIES, account, backend, show } from "../render";

const { errors } = DICTIONARIES.en.common;
const country = (code: string, name: string, currency: string, sourceMarket = true): CountryView => ({ code, name, currency, language: "en", phoneCode: "+1", timeZone: "Europe/London", sourceMarket });
const rows: TravelCostView[] = [
  { countryCode: "IE", countryName: "Ireland", sourceMarket: false, costs: null },
  {
    countryCode: "GB",
    countryName: "United Kingdom",
    sourceMarket: true,
    costs: { flightMinInr: 60000, flightMaxInr: 90000, visaInr: 8000, stayNightMinInr: 3000, stayNightMaxInr: 7000, sourceName: "Fares of three airlines", reliability: "LOW", lastVerifiedOn: "2026-12-01", demo: false },
  },
];

afterEach(() => window.history.replaceState(null, "", "/"));

it("lets an administrator enter the travel costs of a country", async () => {
  window.history.replaceState(null, "", "/admin/benchmarks?tab=travel");
  const { to } = backend({ "GET /admin/travel-costs": rows, "PUT /admin/travel-costs/IE": rows[1] });
  const { user } = show(<Benchmarks />, { as: account("SUPER_ADMIN", { permissions: ["treatment.manage"] }) });

  const table = await screen.findByRole("table", { name: "Travel costs" });
  expect(within(table).getByText("No figures yet")).toBeInTheDocument();
  expect(within(table).getByText("Fares of three airlines")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Enter the travel costs: Ireland" }));

  const form = within(await screen.findByRole("dialog"));
  await user.type(form.getByLabelText("Return flight, lowest price"), "65,000");
  await user.type(form.getByLabelText("Return flight, highest price"), "60000");
  await user.type(form.getByLabelText("Room per night, lowest price"), "3000");
  await user.type(form.getByLabelText("Room per night, highest price"), "7000");
  await user.type(form.getByLabelText("Medical visa"), "0");
  await user.type(form.getByLabelText("Source"), "Fares of three airlines");
  await user.type(form.getByLabelText("Checked on"), "2026-12-01");
  await user.click(form.getByRole("button", { name: "Save" }));
  expect(await form.findByText("The highest value cannot be below the lowest one.")).toBeInTheDocument();
  expect(to("PUT /admin/travel-costs/IE")).toHaveLength(0);

  await user.clear(form.getByLabelText("Return flight, highest price"));
  await user.type(form.getByLabelText("Return flight, highest price"), "95000");
  await user.click(form.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(to("PUT /admin/travel-costs/IE")).toHaveLength(1));
  expect(to("PUT /admin/travel-costs/IE")[0].body).toEqual({
    flightMinInr: 65000, flightMaxInr: 95000, visaInr: 0, stayNightMinInr: 3000, stayNightMaxInr: 7000, sourceName: "Fares of three airlines", reliability: "LOW", lastVerifiedOn: "2026-12-01",
  });
});

it("offers India for the price of a treatment, because nothing can be compared without it", async () => {
  window.history.replaceState(null, "", "/admin/benchmarks");
  const nothing = { items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 };
  backend({ "GET /admin/benchmarks": nothing, "GET /admin/treatments": nothing, "GET /public/countries": [country("GB", "United Kingdom", "GBP"), country("IN", "India", "INR", false)] });
  const { user } = show(<Benchmarks />, { as: account("SUPER_ADMIN", { permissions: ["treatment.manage"] }) });
  await user.click(await screen.findByRole("button", { name: "Add a price" }));
  const form = within(await screen.findByRole("dialog"));
  await user.click(form.getByLabelText("Country"));
  const options = await within(await screen.findByRole("listbox")).findAllByRole("option");
  expect(options.map((o) => o.textContent)).toEqual(["India", "United Kingdom"]);
  await user.click(options[0]);
  expect(form.getByLabelText("Currency")).toHaveValue("INR");
});

it("asks for the day on which a figure was checked, except for illustrations", () => {
  const costs = { flightMinInr: "1", flightMaxInr: "2", visaInr: "0", stayNightMinInr: "1", stayNightMaxInr: "2", sourceName: "Test", reliability: "LOW", lastVerifiedOn: "" };
  const rule = travelCostSchema(errors);
  expect(rule.safeParse(costs).error?.issues.map((i) => i.path[0])).toEqual(["lastVerifiedOn"]);
  expect(rule.safeParse({ ...costs, reliability: "ILLUSTRATIVE" }).success).toBe(true);
  expect(rule.safeParse({ ...costs, lastVerifiedOn: "2999-01-01" }).error?.issues[0].message).toBe("This date is in the future.");
  expect(rule.safeParse({ ...costs, lastVerifiedOn: "2026-01-01", flightMinInr: "0" }).error?.issues.map((i) => i.path[0])).toContain("flightMinInr");

  const price = { treatmentSlug: "knee", countryCode: "IN", amountMin: "280000", amountMax: "480000", currency: "INR", reliability: "MEDIUM", sourceName: "", sourceUrl: "", lastVerifiedOn: "", notes: "" };
  expect(benchmarkSchema(errors).safeParse(price).error?.issues.map((i) => i.path[0]).sort()).toEqual(["lastVerifiedOn", "sourceName"]);
  expect(benchmarkSchema(errors).safeParse({ ...price, reliability: "ILLUSTRATIVE" }).success).toBe(true);
});
