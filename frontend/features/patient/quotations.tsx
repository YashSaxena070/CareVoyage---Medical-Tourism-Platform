"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ConfirmButton, ReasonDialog } from "@/components/form/action-form";
import { BulletList } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { Button } from "@/components/ui/button";
import { Notice, PageHead, Panel } from "@/components/workspace/page";
import { Amount, PdfButton, QuotationSheet } from "@/components/workspace/sheets";
import { Empty, Loaded } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useLocale, useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { api } from "@/lib/api";
import { days } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PageResponse, QuotationComparison, QuotationView } from "@/types/api";
import { PatientStatus, useTreatmentName } from "./shared";

const isOpen = (q: QuotationView) => q.status === "SENT" || q.status === "ACCEPTED";

/** Whether the amounts are final is the first thing a patient has to know. */
function Certainty({ quotation: q }: { quotation: QuotationView }) {
  const t = useMessages("workspace").sheet;
  return <Status value={q.provisional ? "PENDING" : "CONFIRMED"} label={q.provisional ? t.provisional : t.confirmed} />;
}

function Row({ quotation: q }: { quotation: QuotationView }) {
  const sheet = useMessages("workspace").sheet;
  const when = useWhen();
  return (
    <li className="group relative grid items-start gap-x-8 gap-y-3 p-5 transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-mist sm:p-6 md:grid-cols-[1.4fr_1fr_auto]">
      <div>
        <Link
          href={`/patient/quotations/${q.id}`}
          className="font-heading text-xl font-medium text-navy-950 outline-none group-hover:text-teal-700 after:absolute after:inset-0 focus-visible:after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
        >
          {q.hospitalName}
        </Link>
        <p className="mt-1 text-sm leading-6 text-slate">
          {q.hospitalCity} · <span dir="ltr">{q.reference}</span>
        </p>
      </div>
      <div className="space-y-1">
        <PatientStatus kind="quotation" value={q.status} className="flex" />
        {isOpen(q) && <Certainty quotation={q} />}
        {q.status === "SENT" && (
          <p className="text-sm text-slate">
            {sheet.validUntil} {when.date(q.validUntil)}
          </p>
        )}
      </div>
      <Amount value={q.totalInr} converted={q.total} currency={q.rate?.currency} className="text-lg md:text-end" />
    </li>
  );
}

export function Quotations() {
  const t = useMessages("patient").quotations;
  const treatment = useTreatmentName();
  const query = useApi<PageResponse<QuotationView>>("/patient/quotations", { params: { size: 100 } });
  return (
    <>
      <PageHead title={t.title} text={t.text} />
      <Loaded query={query}>
        {({ items }) => {
          if (items.length === 0) return <Empty title={t.none} text={t.noneText} />;
          const inquiries = [...new Set(items.map((q) => q.inquiryId))];
          return (
            <div className="space-y-12">
              {inquiries.map((inquiry) => {
                const all = items.filter((q) => q.inquiryId === inquiry);
                const open = all.filter(isOpen);
                const earlier = all.filter((q) => !isOpen(q));
                return (
                  <section key={inquiry}>
                    <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
                      <h2 className="text-lg font-semibold">
                        {treatment(all[0].treatmentSlug, all[0].treatmentName)}{" "}
                        <span dir="ltr" className="text-sm font-normal whitespace-nowrap text-slate">
                          {all[0].inquiryReference}
                        </span>
                      </h2>
                      {open.length > 1 && (
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/patient/quotations/compare?inquiry=${inquiry}`}>{t.compare}</Link>
                        </Button>
                      )}
                    </div>
                    {open.length > 0 && (
                      <ul className="divide-y divide-line rounded-xl border border-line">
                        {open.map((q) => (
                          <Row key={q.id} quotation={q} />
                        ))}
                      </ul>
                    )}
                    {earlier.length > 0 && (
                      <>
                        <h3 className={cn("mb-3 text-sm text-slate", open.length > 0 && "mt-6")}>{t.earlier}</h3>
                        <ul className="divide-y divide-line rounded-xl border border-line">
                          {earlier.map((q) => (
                            <Row key={q.id} quotation={q} />
                          ))}
                        </ul>
                      </>
                    )}
                  </section>
                );
              })}
            </div>
          );
        }}
      </Loaded>
    </>
  );
}

export function QuotationDetail({ id }: { id: string }) {
  const t = useMessages("patient").quotations;
  const when = useWhen();
  const router = useRouter();
  const treatment = useTreatmentName();
  const query = useApi<QuotationView>(`/quotations/${id}`);
  return (
    <Loaded query={query}>
      {(q) => (
        <>
          <PageHead
            back={{ href: "/patient/quotations", label: t.back }}
            title={q.hospitalName}
            text={
              <>
                {treatment(q.treatmentSlug, q.treatmentName)} · <span dir="ltr">{q.reference}</span>
              </>
            }
          >
            <PdfButton path={`/quotations/${q.id}/pdf`} />
          </PageHead>
          <div className="space-y-6">
            <Panel>
              <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
                <div>
                  <PatientStatus kind="quotation" value={q.status} className="text-base font-semibold" />
                  {q.status === "SENT" && q.provisional && <p className="mt-2 max-w-xl leading-7 text-slate">{t.acceptLater}</p>}
                  {q.responseNote && (
                    <p dir="auto" className="mt-2 max-w-xl leading-7">
                      <span className="text-slate">{fill(t.answered, { date: when.date(q.respondedAt) })}</span> {q.responseNote}
                    </p>
                  )}
                </div>
                {q.status === "SENT" && (
                  <div className="flex flex-wrap gap-2">
                    {!q.provisional && (
                      <ConfirmButton
                        trigger={<Button size="lg">{t.accept}</Button>}
                        title={t.acceptTitle}
                        text={fill(t.acceptText, { hospital: q.hospitalName })}
                        confirm={t.accept}
                        onConfirm={() => api.post(`/patient/quotations/${q.id}/accept`)}
                        done={t.acceptDone}
                        onDone={() => router.push("/patient")}
                      />
                    )}
                    <ReasonDialog
                      trigger={
                        <Button variant="outline" size="lg">
                          {t.decline}
                        </Button>
                      }
                      title={t.declineTitle}
                      label={t.declineReason}
                      submit={t.decline}
                      onSubmit={(reason) => api.post(`/patient/quotations/${q.id}/decline`, { reason })}
                      done={t.declineDone}
                    />
                  </div>
                )}
              </div>
            </Panel>
            <Panel title={<span lang="en">{q.title}</span>}>
              <QuotationSheet quotation={q} />
            </Panel>
          </div>
        </>
      )}
    </Loaded>
  );
}

/** One column for each hospital, one row for each kind of cost. An empty cell is information too. */
export function QuotationCompare({ inquiry }: { inquiry: string }) {
  const t = useMessages("patient").quotations;
  const texts = useMessages("workspace");
  const locale = useLocale();
  const when = useWhen();
  const treatment = useTreatmentName();
  const query = useApi<QuotationComparison>("/patient/quotations/compare", { params: { inquiryId: inquiry } });
  const head = "sticky start-0 z-10 bg-white py-4 pe-6 text-start align-top font-medium sm:min-w-52";
  const cell = "min-w-52 px-4 py-4 align-top";
  return (
    <Loaded query={query}>
      {({ quotations, lines }) => (
        <>
          <PageHead back={{ href: "/patient/quotations", label: t.back }} title={t.compareTitle} text={t.compareText} />
          {quotations.length === 0 ? (
            <Empty title={t.none} text={t.noneText} />
          ) : (
            <div tabIndex={0} role="region" aria-label={t.compareTitle} className="relative overflow-x-auto outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line">
                    <th scope="col" className={cn(head, "ps-4 text-slate")}>
                      {treatment(quotations[0].treatmentSlug, quotations[0].treatmentName)}
                    </th>
                    {quotations.map((q) => (
                      <th key={q.id} scope="col" className={cn(cell, "space-y-2 text-start font-normal")}>
                        <SiteLink href={`/hospitals/${q.hospitalSlug}`} target="_blank" className="font-heading text-lg leading-snug font-medium text-navy-950 hover:text-teal-700">
                          {q.hospitalName}
                        </SiteLink>
                        <span className="block text-slate">{q.hospitalCity}</span>
                        <Certainty quotation={q} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  <tr className="bg-teal-50">
                    <th scope="row" className={cn(head, "bg-teal-50 ps-4 text-base font-semibold")}>
                      {texts.sheet.total}
                    </th>
                    {quotations.map((q) => (
                      <td key={q.id} className={cn(cell, "text-base")}>
                        <Amount value={q.totalInr} converted={q.total} currency={q.rate?.currency} />
                      </td>
                    ))}
                  </tr>
                  {lines.map((line) => (
                    <tr key={line.category}>
                      <th scope="row" className={cn(head, "ps-4")}>
                        {texts.charges[line.category]}
                      </th>
                      {line.cells.map((c, i) => (
                        <td key={quotations[i].id} className={cell}>
                          {c.included && c.amountInr !== null ? (
                            <>
                              <Amount value={c.amountInr} converted={c.amount} currency={quotations[i].rate?.currency} />
                              {c.estimate && <span className="text-slate">{texts.sheet.estimate}</span>}
                            </>
                          ) : (
                            <span className="text-slate">–</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {(
                    [
                      [texts.sheet.stay, (q) => days(q.estimatedStayDays, locale)],
                      [texts.sheet.recovery, (q) => days(q.estimatedRecoveryDays, locale)],
                      [texts.sheet.validUntil, (q) => when.date(q.validUntil)],
                      [
                        texts.sheet.exclusions,
                        (q) => (
                          <div lang="en">
                            <BulletList tone="minus" items={q.exclusions} />
                          </div>
                        ),
                      ],
                    ] as [string, (q: QuotationView) => React.ReactNode][]
                  ).map(([label, value]) => (
                    <tr key={label}>
                      <th scope="row" className={cn(head, "ps-4")}>
                        {label}
                      </th>
                      {quotations.map((q) => (
                        <td key={q.id} className={cell}>
                          {value(q)}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <td className={head} />
                    {quotations.map((q) => (
                      <td key={q.id} className={cell}>
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/patient/quotations/${q.id}`} aria-label={`${t.open}: ${q.hospitalName}`}>
                            {t.open}
                          </Link>
                        </Button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
          {quotations.some((q) => q.provisional) && (
            <Notice tone="warn" title={texts.sheet.provisional} className="mt-6">
              {texts.sheet.provisionalText}
            </Notice>
          )}
        </>
      )}
    </Loaded>
  );
}
