"use client";

import { DownloadIcon } from "lucide-react";
import type { ReactNode } from "react";
import { BulletList, Facts } from "@/components/site/section";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useLocale, useMessages } from "@/i18n/client";
import { rateSource } from "@/i18n/names";
import { fill } from "@/i18n/text";
import { download } from "@/lib/api";
import { days, money, number, rateText } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { InvoiceView, QuotationView } from "@/types/api";
import { Notice } from "./page";

/** Rupees are binding, so they stand first. The conversion below only helps the reader. */
export function Amount({ value, converted, currency, className }: { value: number; converted?: number | null; currency?: string; className?: string }) {
  const t = useMessages("workspace").sheet;
  const locale = useLocale();
  return (
    <span className={cn("block", className)}>
      <span className="font-semibold text-navy-950 tabular-nums">{money(value, "INR", locale)}</span>
      {converted != null && currency && currency !== "INR" && (
        <span className="block text-sm font-normal text-slate tabular-nums">{fill(t.about, { amount: money(converted, currency, locale) })}</span>
      )}
    </span>
  );
}

export function PdfButton({ path }: { path: string }) {
  const t = useMessages("workspace").sheet;
  const action = useAction(() => download(path));
  return (
    <Button variant="outline" disabled={action.isPending} onClick={() => action.mutate()}>
      <DownloadIcon aria-hidden="true" />
      {t.pdf}
    </Button>
  );
}

interface Line {
  kind?: string;
  description: string;
  quantity: number;
  unitAmountInr: number;
  amountInr: number;
  estimate?: boolean;
}

function Lines({ lines }: { lines: Line[] }) {
  const t = useMessages("workspace").sheet;
  const locale = useLocale();
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-line text-slate">
          <th className="py-3 text-start font-medium">{t.description}</th>
          <th className="py-3 ps-6 text-end font-medium max-sm:hidden">{t.quantity}</th>
          <th className="py-3 ps-6 text-end font-medium max-sm:hidden">{t.unit}</th>
          <th className="py-3 ps-6 text-end font-medium">{t.amount}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line border-b border-line">
        {lines.map((line, i) => (
          <tr key={i} className="align-top">
            <td className="py-3.5">
              {line.kind && <span className="block text-slate">{line.kind}</span>}
              <span lang="en" className="font-medium break-words text-navy-950">
                {line.description}
              </span>
              {line.quantity !== 1 && (
                <span className="block text-slate sm:hidden">
                  {number(line.quantity, locale)} × {money(line.unitAmountInr, "INR", locale)}
                </span>
              )}
            </td>
            <td className="py-3.5 ps-6 text-end tabular-nums max-sm:hidden">{number(line.quantity, locale)}</td>
            <td className="py-3.5 ps-6 text-end tabular-nums max-sm:hidden">{money(line.unitAmountInr, "INR", locale)}</td>
            <td className="py-3.5 ps-6 text-end tabular-nums">
              {money(line.amountInr, "INR", locale)}
              {line.estimate && <span className="block text-slate">{t.estimate}</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Totals({ rows }: { rows: [label: string, value: ReactNode, strong?: boolean][] }) {
  return (
    <dl className="ms-auto w-full max-w-sm space-y-2 pt-4">
      {rows.map(([label, value, strong]) => (
        <div key={label} className={cn("flex items-start justify-between gap-8", strong ? "border-t border-line pt-3 text-base font-semibold" : "text-sm")}>
          <dt className={cn(!strong && "text-slate")}>{label}</dt>
          <dd className="text-end tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function RateNote({ currency, rate, provider, at }: { currency: string; rate: number; provider: string; at: string }) {
  const t = useMessages("workspace").sheet;
  const common = useMessages("common");
  const locale = useLocale();
  const when = useWhen();
  if (currency === "INR") return null;
  return <p className="text-sm leading-6 text-slate">{fill(t.rate, { rate: rateText(currency, rate, locale), provider: rateSource(common, provider), date: when.date(at) })}</p>;
}

/** Everything a hospital wrote into a quotation. It says at the top whether the amounts are final. */
export function QuotationSheet({ quotation: q }: { quotation: QuotationView }) {
  const t = useMessages("workspace");
  const locale = useLocale();
  const when = useWhen();
  return (
    <div className="space-y-8">
      <Notice tone={q.provisional ? "warn" : "good"} title={q.provisional ? t.sheet.provisional : t.sheet.confirmed}>
        {q.provisional ? t.sheet.provisionalText : fill(t.sheet.confirmedText, { hospital: when.date(q.hospitalConfirmedAt), doctor: when.date(q.doctorConfirmedAt) })}
      </Notice>
      <Facts
        items={[
          ...(q.doctorName ? ([[t.sheet.doctor, q.doctorName]] as [string, ReactNode][]) : []),
          [t.sheet.stay, days(q.estimatedStayDays, locale)],
          [t.sheet.recovery, days(q.estimatedRecoveryDays, locale)],
          [t.sheet.byHospital, q.hospitalConfirmedAt ? when.date(q.hospitalConfirmedAt) : t.sheet.notYet],
          [t.sheet.byDoctor, q.doctorConfirmedAt ? when.date(q.doctorConfirmedAt) : t.sheet.notYet],
          [t.sheet.validUntil, when.date(q.validUntil)],
        ]}
      />
      <div>
        <Lines lines={q.items.map((item) => ({ ...item, kind: t.charges[item.category] }))} />
        <Totals rows={[[t.sheet.total, <Amount key="total" value={q.totalInr} converted={q.total} currency={q.rate?.currency} />, true]]} />
      </div>
      {q.rate && <RateNote currency={q.rate.currency} rate={q.rate.rate} provider={q.rate.provider} at={q.rate.takenAt} />}
      {q.exclusions.length > 0 && (
        <div>
          <h3 className="mb-3 font-semibold">{t.sheet.exclusions}</h3>
          <div lang="en" className="text-sm">
            <BulletList tone="minus" items={q.exclusions} />
          </div>
        </div>
      )}
      <div>
        <h3 className="mb-2 font-semibold">{t.sheet.terms}</h3>
        <p lang="en" className="max-w-3xl text-sm leading-6 whitespace-pre-line text-slate">
          {q.terms}
        </p>
      </div>
    </div>
  );
}

export function InvoiceSheet({ invoice: i }: { invoice: InvoiceView }) {
  const t = useMessages("workspace").sheet;
  const locale = useLocale();
  const rows: [string, ReactNode, boolean?][] = [[t.subtotal, money(i.subtotalInr, "INR", locale)]];
  if (i.taxInr > 0) rows.push([t.tax, money(i.taxInr, "INR", locale)]);
  rows.push([t.total, <Amount key="total" value={i.totalInr} converted={i.total} currency={i.rate.currency} />, true]);
  if (i.paidInr > 0) rows.push([t.paid, money(i.paidInr, "INR", locale)]);
  if (i.paidInr > 0 && i.outstandingInr > 0) rows.push([t.outstanding, <Amount key="open" value={i.outstandingInr} converted={i.outstanding} currency={i.rate.currency} />, true]);
  return (
    <div className="space-y-6">
      <div>
        <Lines lines={i.items} />
        <Totals rows={rows} />
      </div>
      <RateNote currency={i.rate.currency} rate={i.rate.rate} provider={i.rate.provider} at={i.rate.fetchedAt} />
      {i.note && (
        <p lang="en" className="max-w-3xl text-sm leading-6 whitespace-pre-line text-slate">
          {i.note}
        </p>
      )}
    </div>
  );
}
