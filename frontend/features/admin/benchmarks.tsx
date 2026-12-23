"use client";

import type { ReactElement } from "react";
import { FormDialog } from "@/components/form/action-form";
import { ComboboxField, SelectField, TextareaField, TextField } from "@/components/form/fields";
import { DemoTag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
import { ApiTable, DataTable, RowActions, Stacked } from "@/components/workspace/data-table";
import { PageHead } from "@/components/workspace/page";
import { Loaded } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { TabLinks, useTab } from "@/components/workspace/tab-links";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { currencyName, inr, money } from "@/lib/format";
import { dayIn } from "@/lib/time";
import type { BenchmarkView, CountryView, PageResponse, Reliability, TravelCostView, TreatmentCard } from "@/types/api";
import { benchmarkSchema, travelCostSchema } from "@/validations/admin";
import { INDIA } from "@/validations/common";

const RELIABILITY: Record<Reliability, { label: string; tone: "good" | "active" | "waiting" | "quiet"; hint: string }> = {
  HIGH: { label: "High", tone: "good", hint: "Official statistics or a published price list" },
  MEDIUM: { label: "Medium", tone: "active", hint: "A study or a large survey" },
  LOW: { label: "Low", tone: "waiting", hint: "Single offers or press reports" },
  ILLUSTRATIVE: { label: "Illustrative", tone: "quiet", hint: "An example without a source" },
};
const RELIABILITY_OPTIONS = (Object.keys(RELIABILITY) as Reliability[]).map((value) => ({ value, label: RELIABILITY[value].label }));
const RELIABILITY_CHOICES = RELIABILITY_OPTIONS.map((o) => ({ value: o.value, label: `${o.label}: ${RELIABILITY[o.value].hint}` }));
const CURRENCIES = ["USD", "GBP", "EUR", "CAD", "AUD", "AED", "SAR", "INR"];

const useTreatmentOptions = () => (useApi<PageResponse<TreatmentCard>>("/admin/treatments", { params: { size: 100 } }).data?.items ?? []).map((t) => ({ value: t.slug, label: t.name }));
/** India first: without the price there, nothing can be compared. */
const useCountries = () => [...(useApi<CountryView[]>("/public/countries").data ?? [])].sort((a, b) => Number(b.code === "IN") - Number(a.code === "IN"));

function BenchmarkDialog({ value: b, trigger }: { value?: BenchmarkView; trigger: ReactElement }) {
  const { errors, optional } = useMessages("common");
  const treatments = useTreatmentOptions();
  const countries = useCountries();
  return (
    <FormDialog
      wide
      trigger={trigger}
      title={b ? `${b.treatmentName} in ${b.countryName}` : "Add a typical price"}
      text="What patients usually pay in this country. The website names the source and the date next to it, and never calls it a quotation. A comparison needs the price in India and the price in the country of the patient."
      schema={benchmarkSchema(errors)}
      values={{
        treatmentSlug: b?.treatmentSlug ?? "",
        countryCode: b?.countryCode ?? "",
        amountMin: b ? String(b.amountMin) : "",
        amountMax: b ? String(b.amountMax) : "",
        currency: b?.currency ?? "USD",
        reliability: b?.reliability ?? "MEDIUM",
        sourceName: b?.sourceName ?? "",
        sourceUrl: b?.sourceUrl ?? "",
        lastVerifiedOn: b?.lastVerifiedOn ?? "",
        notes: b?.notes ?? "",
      }}
      onSubmit={(v) => api.post<BenchmarkView>("/admin/benchmarks", { ...v, sourceName: v.sourceName || null, sourceUrl: v.sourceUrl || null, lastVerifiedOn: v.lastVerifiedOn || null, notes: v.notes || null })}
      submit="Save"
      done="The price was saved"
    >
      {({ control, setValue }) => (
        <div className="grid gap-5 sm:grid-cols-2">
          {!b && (
            <>
              <ComboboxField control={control} name="treatmentSlug" label="Treatment" options={treatments} placeholder="Choose a treatment" search="Search treatments" empty="No treatment matches" />
              <ComboboxField
                control={control}
                name="countryCode"
                label="Country"
                options={countries.map((c) => ({ value: c.code, label: c.name }))}
                placeholder="Choose a country"
                search="Search countries"
                empty="No country matches"
                onPick={(code) => {
                  const currency = countries.find((c) => c.code === code)?.currency;
                  if (currency && CURRENCIES.includes(currency)) setValue("currency", currency);
                }}
              />
            </>
          )}
          <TextField control={control} name="amountMin" label="Lowest price" inputMode="decimal" />
          <TextField control={control} name="amountMax" label="Highest price" inputMode="decimal" />
          <SelectField control={control} name="currency" label="Currency" options={CURRENCIES.map((value) => ({ value, label: `${value}, ${currencyName(value)}` }))} />
          <SelectField control={control} name="reliability" label="Reliability" options={RELIABILITY_CHOICES} />
          <TextField control={control} name="sourceName" label="Source" placeholder="Institute, title and year" maxLength={200} />
          <TextField control={control} name="lastVerifiedOn" type="date" max={dayIn(INDIA)} label="Checked on" />
          <TextField control={control} name="sourceUrl" type="url" label="Web address of the source" optional={optional} className="sm:col-span-2" maxLength={500} />
          <TextareaField control={control} name="notes" label="Note" optional={optional} hint="For example what the price does not include" className="sm:col-span-2" rows={2} maxLength={500} />
        </div>
      )}
    </FormDialog>
  );
}

function TreatmentPrices() {
  const when = useWhen();
  const treatments = useTreatmentOptions();
  const countries = useCountries();
  return (
    <ApiTable<BenchmarkView>
      path="/admin/benchmarks"
      label="Price benchmarks"
      filters={[
        { name: "treatment", label: "Treatment", all: "Every treatment", options: treatments },
        { name: "country", label: "Country", all: "Every country", options: countries.filter((c) => c.sourceMarket || c.code === "IN").map((c) => ({ value: c.code, label: c.name })) },
        { name: "reliability", label: "Reliability", all: "Any", options: RELIABILITY_OPTIONS },
      ]}
      empty="No price matches"
      columns={[
        { head: "Treatment", cell: (b) => <Stacked main={<span className="font-semibold text-navy-950">{b.treatmentName}</span>} sub={b.countryName} /> },
        {
          head: "Typical price",
          cell: (b) => <Stacked main={`${money(b.amountMin, b.currency)} – ${money(b.amountMax, b.currency)}`} sub={b.currency !== "INR" && `${inr(Math.round(b.minInr))} – ${inr(Math.round(b.maxInr))}`} />,
        },
        { head: "Reliability", cell: (b) => <Status value={b.reliability} label={RELIABILITY[b.reliability].label} tone={RELIABILITY[b.reliability].tone} /> },
        {
          head: "Source",
          cell: (b) => (
            <Stacked
              main={
                b.sourceUrl ? (
                  <a href={b.sourceUrl} target="_blank" rel="noreferrer" className="font-medium text-teal-700 hover:underline">
                    {b.sourceName ?? b.sourceUrl}
                  </a>
                ) : (
                  (b.sourceName ?? "No source")
                )
              }
              sub={b.lastVerifiedOn ? `Checked on ${when.date(b.lastVerifiedOn)}` : b.demo ? <DemoTag>Demo figure</DemoTag> : "Never checked"}
            />
          ),
        },
        {
          head: "Action",
          end: true,
          cell: (b) => (
            <RowActions>
              <BenchmarkDialog
                value={b}
                trigger={
                  <Button variant="outline" size="sm" aria-label={`Change ${b.treatmentName} in ${b.countryName}`}>
                    Change
                  </Button>
                }
              />
            </RowActions>
          ),
        },
      ]}
      rowKey={(b) => b.id}
    />
  );
}

function TravelCostDialog({ value: { countryCode, countryName, costs: c }, trigger }: { value: TravelCostView; trigger: ReactElement }) {
  const { errors } = useMessages("common");
  const typed = (value: number | undefined) => (value === undefined ? "" : String(value));
  return (
    <FormDialog
      wide
      trigger={trigger}
      title={`Travel costs: ${countryName}`}
      text="All amounts in rupees. The website converts them for the visitor and names the source."
      schema={travelCostSchema(errors)}
      values={{
        flightMinInr: typed(c?.flightMinInr),
        flightMaxInr: typed(c?.flightMaxInr),
        visaInr: typed(c?.visaInr),
        stayNightMinInr: typed(c?.stayNightMinInr),
        stayNightMaxInr: typed(c?.stayNightMaxInr),
        reliability: c?.reliability ?? "LOW",
        sourceName: c?.sourceName ?? "",
        lastVerifiedOn: c?.lastVerifiedOn ?? "",
      }}
      onSubmit={(v) => api.put<TravelCostView>(`/admin/travel-costs/${countryCode}`, { ...v, lastVerifiedOn: v.lastVerifiedOn || null })}
      submit="Save"
      done="The travel costs were saved"
    >
      {({ control }) => (
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField control={control} name="flightMinInr" label="Return flight, lowest price" inputMode="decimal" />
          <TextField control={control} name="flightMaxInr" label="Return flight, highest price" inputMode="decimal" />
          <TextField control={control} name="stayNightMinInr" label="Room per night, lowest price" inputMode="decimal" />
          <TextField control={control} name="stayNightMaxInr" label="Room per night, highest price" inputMode="decimal" />
          <TextField control={control} name="visaInr" label="Medical visa" hint="Zero where it is free" inputMode="decimal" />
          <SelectField control={control} name="reliability" label="Reliability" options={RELIABILITY_CHOICES} />
          <TextField control={control} name="sourceName" label="Source" placeholder="Fares of three airlines" maxLength={200} />
          <TextField control={control} name="lastVerifiedOn" type="date" max={dayIn(INDIA)} label="Checked on" />
        </div>
      )}
    </FormDialog>
  );
}

function TravelCosts() {
  const when = useWhen();
  const query = useApi<TravelCostView[]>("/admin/travel-costs");
  const range = (min: number, max: number) => `${inr(min)} – ${inr(max)}`;
  return (
    <>
      <p className="mb-5 max-w-3xl text-sm leading-6 text-slate">
        One return flight and one visa for one person, and one room for one night near the hospital. Where a country has no figures, the website shows only the treatment and the agency fee, says so, and names no saving.
      </p>
      <Loaded query={query}>
        {(rows) => (
          <DataTable
            label="Travel costs"
            rows={rows}
            rowKey={(r) => r.countryCode}
            columns={[
              { head: "Country", cell: (r) => <span className="font-semibold text-navy-950">{r.countryName}</span> },
              { head: "Return flight", cell: ({ costs: c }) => (c ? range(c.flightMinInr, c.flightMaxInr) : "–") },
              { head: "Visa", cell: ({ costs: c }) => (c ? inr(c.visaInr) : "–") },
              { head: "Room per night", cell: ({ costs: c }) => (c ? range(c.stayNightMinInr, c.stayNightMaxInr) : "–") },
              {
                head: "Source",
                cell: ({ costs: c, sourceMarket }) =>
                  c ? (
                    <Stacked main={c.sourceName} sub={c.lastVerifiedOn ? `Checked on ${when.date(c.lastVerifiedOn)}` : c.demo ? <DemoTag>Demo figure</DemoTag> : "Never checked"} />
                  ) : (
                    <Status value="MISSING" label="No figures yet" tone={sourceMarket ? "waiting" : "quiet"} />
                  ),
              },
              {
                head: "Action",
                end: true,
                cell: (r) => (
                  <RowActions>
                    <TravelCostDialog
                      value={r}
                      trigger={
                        <Button variant="outline" size="sm" aria-label={`${r.costs ? "Change" : "Enter"} the travel costs: ${r.countryName}`}>
                          {r.costs ? "Change" : "Enter"}
                        </Button>
                      }
                    />
                  </RowActions>
                ),
              },
            ]}
          />
        )}
      </Loaded>
    </>
  );
}

const TABS = [
  { key: "", label: "Treatments" },
  { key: "travel", label: "Travel" },
];

export function Benchmarks() {
  const tab = useTab(TABS);
  return (
    <>
      <PageHead title="Price benchmarks" text="Typical prices in India and in the countries of the patients, and what the journey costs. The comparison on the website uses them, always with their source.">
        {tab === "" && <BenchmarkDialog trigger={<Button>Add a price</Button>} />}
      </PageHead>
      <TabLinks label="Parts of the price benchmarks" tabs={TABS} current={tab} />
      {tab === "travel" ? <TravelCosts /> : <TreatmentPrices />}
    </>
  );
}
