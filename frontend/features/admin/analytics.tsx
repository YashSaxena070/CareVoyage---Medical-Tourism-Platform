"use client";

import { DataTable, Filters } from "@/components/workspace/data-table";
import { Metrics } from "@/components/workspace/metrics";
import { PageHead, Panel, Section } from "@/components/workspace/page";
import { Loaded, PageSkeleton } from "@/components/workspace/state";
import { useApi, type Params } from "@/hooks/use-api";
import { useUrlState } from "@/hooks/use-url-state";
import { date, days, inr, month, number, percent, shortInr } from "@/lib/format";
import { staffLabel } from "@/lib/labels";
import { dayIn } from "@/lib/time";
import type { AnalyticsView, BookingKind, BookingStatus, CountryView, HospitalProfileView, MonthPoint, PageResponse, TreatmentCard } from "@/types/api";
import { INDIA } from "@/validations/common";
import { BarList, ChartPanel, ColumnChart, Meter } from "./charts";

const KINDS: Record<BookingKind, string> = { SERVICE: "Flights, visas and services", TRANSPORT: "Rides", STAY: "Places to stay" };
const BOOKING_STATUSES: BookingStatus[] = ["REQUESTED", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"];

const shortMonth = (m: MonthPoint) => month(m.month).slice(0, 3);
const fullMonth = (m: MonthPoint) => month(m.month);

/** Three small charts with one scale. Lines on top of each other would hide low numbers. */
const COUNTS = [
  { key: "patients", label: "New patients" },
  { key: "inquiries", label: "Inquiries" },
  { key: "conversions", label: "Accepted quotations" },
] as const;

function Months({ data }: { data: AnalyticsView }) {
  const max = Math.max(4, ...data.months.flatMap((m) => [m.patients, m.inquiries, m.conversions]));
  const totals = { patients: data.totals.newPatients, inquiries: data.totals.inquiries, conversions: data.totals.conversions };
  return (
    <ChartPanel
      title="Month by month"
      text={`${date(data.from)} to ${date(data.to)}. The columns show whole months.`}
      rows={data.months}
      rowKey={(m) => m.month}
      columns={[{ head: "Month", cell: fullMonth }, ...COUNTS.map((c) => ({ head: c.label, end: true, cell: (m: MonthPoint) => number(m[c.key]) }))]}
    >
      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-3">
        {COUNTS.map((c) => (
          <div key={c.key} className="min-w-0">
            <p className="text-sm text-slate">{c.label}</p>
            <p className="mt-1 mb-3 font-heading text-4xl font-medium text-navy-950">{number(totals[c.key])}</p>
            <ColumnChart label={`${c.label} per month`} rows={data.months} value={(m) => m[c.key]} tick={shortMonth} title={fullMonth} format={(v) => number(v)} max={max} height={170} axisWidth={24} />
          </div>
        ))}
      </div>
    </ChartPanel>
  );
}

function waiting(hours: number | null) {
  if (hours === null) return "–";
  return hours < 48 ? `${number(hours)} h` : days(Math.round(hours / 24));
}

function Care({ data }: { data: AnalyticsView }) {
  const t = data.totals;
  return (
    <Metrics
      items={[
        { label: "Consultations held", value: number(t.completedConsultations) },
        { label: "Quotations sent", value: number(t.quotationsSent) },
        { label: "Inquiries that became treatments", value: t.conversionPercent === null ? "–" : percent(t.conversionPercent), hint: "Accepted quotations per inquiry" },
        { label: "Time to the first consultation", value: waiting(t.averageHoursToConsultation), hint: "Average, from the inquiry on" },
        { label: "Satisfaction", value: t.satisfaction === null ? "–" : `${number(t.satisfaction, "en", 1)} of 5`, hint: `${number(t.satisfactionCount)} ${t.satisfactionCount === 1 ? "review" : "reviews"}` },
        { label: "Identity checks waiting", value: number(t.pendingVerifications), hint: "Right now", href: "/coordinator/verifications" },
      ]}
    />
  );
}

function Money({ data }: { data: AnalyticsView }) {
  const t = data.totals;
  return (
    <Section title="Money" text="Payments that arrived in this period, less refunds. Agency fees and hospital charges never mix.">
      <div className="space-y-6">
        <Metrics
          className="lg:grid-cols-4"
          items={[
            { label: "All payments", value: <Rupees value={t.revenueInr} /> },
            { label: "Agency fees", value: <Rupees value={t.agencyFeesInr} /> },
            { label: "Hospital charges", value: <Rupees value={t.hospitalPaymentsInr} /> },
            { label: "Still open", value: <Rupees value={t.outstandingInr} />, hint: "Invoices that were sent", href: "/coordinator/invoices" },
          ]}
        />
        <ChartPanel
          title="Agency fees per month"
          rows={data.months}
          rowKey={(m) => m.month}
          columns={[
            { head: "Month", cell: fullMonth },
            { head: "Agency fees", end: true, cell: (m) => inr(m.agencyFeesInr) },
          ]}
        >
          <ColumnChart label="Agency fees per month in rupees" rows={data.months} value={(m) => m.agencyFeesInr} tick={shortMonth} title={fullMonth} format={inr} axis={shortInr} axisWidth={52} />
        </ChartPanel>
      </div>
    </Section>
  );
}

const Rupees = ({ value }: { value: number }) => <span className="text-2xl sm:text-3xl">{inr(Math.round(value))}</span>;

function Hospitals({ data }: { data: AnalyticsView }) {
  return (
    <Section title="Hospitals" text="Cases that were sent to a hospital in this period, and what became of them.">
      <DataTable
        label="Hospitals"
        rows={data.hospitals}
        rowKey={(h) => h.slug}
        empty="No case was sent to a hospital in this period"
        columns={[
          { head: "Hospital", cell: (h) => <span className="font-semibold text-navy-950">{h.name}</span> },
          { head: "Cases", end: true, cell: (h) => number(h.inquiries) },
          { head: "Accepted", end: true, cell: (h) => number(h.accepted) },
          { head: "Quoted", end: true, cell: (h) => number(h.quoted) },
          { head: "Chosen by the patient", end: true, cell: (h) => number(h.selected) },
        ]}
      />
    </Section>
  );
}

function Travel({ data }: { data: AnalyticsView }) {
  const count = (kind: BookingKind, status?: BookingStatus) => data.travel.filter((t) => t.kind === kind && (!status || t.status === status)).reduce((sum, t) => sum + t.count, 0);
  return (
    <Section title="Travel bookings">
      <DataTable
        label="Travel bookings"
        rows={Object.keys(KINDS) as BookingKind[]}
        rowKey={(kind) => kind}
        columns={[
          { head: "Kind", cell: (kind) => <span className="font-semibold text-navy-950">{KINDS[kind]}</span> },
          ...BOOKING_STATUSES.map((status) => ({ head: staffLabel(status), end: true, cell: (kind: BookingKind) => number(count(kind, status)) })),
          { head: "Total", end: true, cell: (kind) => <span className="font-semibold text-navy-950">{number(count(kind))}</span> },
        ]}
      />
    </Section>
  );
}

function Workload({ data }: { data: AnalyticsView }) {
  return (
    <Section title="Coordinators right now" text="This table does not depend on the filters.">
      <DataTable
        label="Workload of the coordinators"
        rows={data.coordinators}
        empty="No coordinators yet"
        columns={[
          { head: "Coordinator", cell: (c) => <span className="font-semibold text-navy-950">{c.name}</span> },
          { head: "Patients", cell: (c) => <Meter label={`Patients of ${c.name}`} value={c.activePatients} max={c.maxActivePatients} />, className: "md:min-w-56" },
          { head: "Open tasks", end: true, cell: (c) => number(c.openTasks) },
          { head: "Overdue tasks", end: true, cell: (c) => (c.overdueTasks > 0 ? <span className="font-semibold text-red-700">{number(c.overdueTasks)}</span> : "0") },
          { head: "New patients", end: true, cell: (c) => (c.available ? "Yes" : "Not now") },
        ]}
      />
    </Section>
  );
}

export function Analytics() {
  const url = useUrlState();
  const params: Params = Object.fromEntries(["from", "to", "country", "treatment", "hospital"].map((key) => [key, url.get(key)]));
  const query = useApi<AnalyticsView>("/admin/analytics", { params });
  const countries = useApi<CountryView[]>("/public/countries").data ?? [];
  const treatments = useApi<PageResponse<TreatmentCard>>("/admin/treatments", { params: { size: 100 } }).data?.items ?? [];
  const hospitals = useApi<PageResponse<HospitalProfileView>>("/admin/hospitals", { params: { size: 100 } }).data?.items ?? [];
  const today = dayIn(INDIA);
  return (
    <>
      <PageHead title="Analytics" text="Whole days in Indian time. Names and medical details of patients are not part of this page." />
      <Filters
        filters={[
          { name: "from", label: "From", date: true, max: today, fallback: query.data?.from },
          { name: "to", label: "To", date: true, max: today, fallback: query.data?.to },
          { name: "country", label: "Country", all: "Every country", options: countries.filter((c) => c.code !== "IN").map((c) => ({ value: c.code, label: c.name })) },
          { name: "treatment", label: "Treatment", all: "Every treatment", options: treatments.map((t) => ({ value: t.slug, label: t.name })) },
          { name: "hospital", label: "Hospital", all: "Every hospital", options: hospitals.map((h) => ({ value: h.slug, label: h.name })) },
        ]}
      />
      <Loaded query={query} skeleton={<PageSkeleton />}>
        {(data) => {
          const first = data.funnel[0]?.count ?? 0;
          return (
            <div className="space-y-8">
              <Months data={data} />
              <Care data={data} />
              <div className="grid items-start gap-6 xl:grid-cols-3">
                <Panel title="From the inquiry to the treatment" text="Inquiries of this period, and how far they came.">
                  <BarList rows={data.funnel.map((f, i) => ({ key: f.code, label: f.name, value: f.count, hint: i > 0 && first > 0 ? percent((f.count / first) * 100) : undefined }))} />
                </Panel>
                <Panel title="Where new patients live">
                  <BarList rows={data.patientsByCountry.map((c) => ({ key: c.code, label: c.name, value: c.count }))} />
                </Panel>
                <Panel title="What they ask for">
                  <BarList rows={data.inquiriesByTreatment.map((t) => ({ key: t.code, label: t.name, value: t.count }))} />
                </Panel>
              </div>
              <Money data={data} />
              <Hospitals data={data} />
              <Travel data={data} />
              <Workload data={data} />
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
