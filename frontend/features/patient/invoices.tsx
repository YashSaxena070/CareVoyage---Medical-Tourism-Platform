"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FormError, useErrorText } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { DataTable } from "@/components/workspace/data-table";
import { Notice, PageHead, Panel } from "@/components/workspace/page";
import { useAccount } from "@/components/workspace/session";
import { Amount, InvoiceSheet, PdfButton } from "@/components/workspace/sheets";
import { Empty, Loaded } from "@/components/workspace/state";
import { useApi, useRefresh } from "@/hooks/use-api";
import { useUrlState } from "@/hooks/use-url-state";
import { useWhen } from "@/hooks/use-when";
import { useLocale, useMessages } from "@/i18n/client";
import { rateSource } from "@/i18n/names";
import { fill } from "@/i18n/text";
import { api } from "@/lib/api";
import { currencyName, joined, money, rateText } from "@/lib/format";
import { loadCheckout, openCheckout } from "@/services/checkout";
import type { InvoiceView, PageResponse, PatientProfileView, PaymentOption, PaymentOrder, PaymentProvider, PaymentStatus, PaymentView } from "@/types/api";
import { PatientStatus } from "./shared";

const PROVIDERS: Record<PaymentProvider, string> = { RAZORPAY: "Razorpay", STRIPE: "Stripe", SANDBOX: "CareVoyage Test", OFFLINE: "CareVoyage" };

/** First the currency and the provider, then the exact amount, then the page of the provider. Nothing is charged before the last step. */
function PayDialog({ invoice }: { invoice: InvoiceView }) {
  const t = useMessages("patient").invoices;
  const common = useMessages("common");
  const locale = useLocale();
  const account = useAccount();
  const refresh = useRefresh();
  const errorText = useErrorText();
  const profile = useApi<PatientProfileView>("/patient/profile");
  const options = useApi<PaymentOption[]>("/patient/payment-options");
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState("");
  const [wanted, setWanted] = useState("");
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const find = (code?: string) => options.data?.find((o) => o.currency === code);
  const option = find(chosen) ?? find(profile.data?.preferredCurrency) ?? find("INR") ?? options.data?.[0];
  const providers = option?.providers ?? [];
  const provider = providers.find((p) => p === wanted) ?? providers[0];
  // Sending the same request twice must not start two payments. Another choice or a new attempt gets a new key
  const request = useRef({ choice: "", key: "" });

  const attempt = async (step: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await step();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const finish = async (payment: PaymentView | null) => {
    await refresh();
    setOpen(!payment || payment.status === "FAILED");
    if (!payment) return;
    if (payment.status === "FAILED") {
      request.current.choice = "";
      setOrder(null);
      setError(t.failed);
      return;
    }
    if (payment.status === "CAPTURED") toast.success(t.paid);
    else toast.info(t.processing);
  };
  const prepare = () =>
    attempt(async () => {
      const body = { currency: option!.currency, provider };
      const choice = JSON.stringify(body);
      if (request.current.choice !== choice) request.current = { choice, key: crypto.randomUUID() };
      setOrder(await api.post<PaymentOrder>(`/patient/invoices/${invoice.id}/pay`, body, { headers: { "Idempotency-Key": request.current.key } }));
    });
  const test = (success: boolean) => attempt(async () => finish(await api.post<PaymentView>(`/patient/payments/${order!.paymentId}/sandbox`, { success })));
  const real = () =>
    attempt(async () => {
      await loadCheckout();
      // The window of the provider lies above the page. This dialog would keep every click away from it, so it closes first
      setOpen(false);
      try {
        await finish(await openCheckout(order!, { name: account.fullName, email: account.email }));
      } catch (e) {
        setOpen(true);
        throw e;
      }
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setOrder(null);
        setError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button size="lg">{t.pay}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader className="pe-8">
          <DialogTitle className="text-xl leading-snug">{fill(t.payTitle, { number: invoice.number })}</DialogTitle>
          <DialogDescription className="leading-6">{t.payText}</DialogDescription>
        </DialogHeader>
        {order ? (
          <div className="space-y-5">
            <div className="rounded-lg bg-brand-50 px-5 py-4">
              <p className="font-heading text-2xl font-medium text-ink-950">{fill(t.charge, { amount: money(order.amount, order.currency, locale) })}</p>
              {order.currency !== "INR" && (
                <p className="mt-1 text-sm leading-6 text-slate">
                  {fill(t.chargeRate, { inr: money(order.amountInr, "INR", locale), rate: rateText(order.currency, order.rate.rate, locale), provider: rateSource(common, order.rate.provider) })}
                </p>
              )}
            </div>
            {order.provider === "SANDBOX" ? (
              <>
                <Notice tone="warn">{t.test}</Notice>
                <div className="flex flex-wrap gap-2">
                  <Button disabled={busy} onClick={() => test(true)}>
                    {busy && <Spinner />}
                    {t.testSuccess}
                  </Button>
                  <Button variant="outline" disabled={busy} onClick={() => test(false)}>
                    {t.testFailure}
                  </Button>
                </div>
              </>
            ) : order.checkoutUrl ? (
              <>
                <p className="text-sm leading-6 text-slate">{fill(t.leave, { provider: PROVIDERS[order.provider] })}</p>
                <Button asChild size="lg">
                  <a href={order.checkoutUrl}>{t.toProvider}</a>
                </Button>
              </>
            ) : (
              <Button size="lg" disabled={busy} onClick={real}>
                {busy && <Spinner />}
                {t.toProvider}
              </Button>
            )}
          </div>
        ) : (
          <form
            method="post"
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              void prepare();
            }}
          >
            <div>
              <label htmlFor="pay-currency" className="mb-1.5 block text-sm font-medium">
                {t.currency}
              </label>
              <NativeSelect id="pay-currency" className="w-full" value={option?.currency ?? ""} onChange={(e) => setChosen(e.target.value)}>
                {(options.data ?? []).map((o) => (
                  <NativeSelectOption key={o.currency} value={o.currency}>
                    {joined([o.currency, currencyName(o.currency, locale)], locale)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            {providers.length > 1 && (
              <div>
                <label htmlFor="pay-provider" className="mb-1.5 block text-sm font-medium">
                  {t.provider}
                </label>
                <NativeSelect id="pay-provider" className="w-full" value={provider} onChange={(e) => setWanted(e.target.value)}>
                  {providers.map((p) => (
                    <NativeSelectOption key={p} value={p}>
                      {PROVIDERS[p]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
            )}
            {options.data?.length === 0 && <Notice tone="warn">{common.errors.codes.GATEWAY_NOT_CONNECTED}</Notice>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy || !option}>
                {busy && <Spinner />}
                {t.next}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                {common.cancel}
              </Button>
            </div>
          </form>
        )}
        <FormError>{error}</FormError>
      </DialogContent>
    </Dialog>
  );
}

function Payments({ invoiceId }: { invoiceId?: string }) {
  const t = useMessages("patient").invoices;
  const locale = useLocale();
  const when = useWhen();
  const query = useApi<PageResponse<PaymentView>>("/patient/payments", { params: { invoiceId, size: 50 } });
  if (invoiceId && query.data?.items.length === 0) return null;
  return (
    <section>
      <h2 className="mb-4 text-lg font-semibold">{t.payments}</h2>
      <Loaded query={query}>
        {({ items }) => (
          <DataTable
            label={t.payments}
            rows={items}
            empty={t.paymentsNone}
            columns={[
              { head: t.date, cell: (p) => when.dateTime(p.paidAt ?? p.createdAt) },
              { head: t.number, cell: (p) => <span dir="ltr">{p.invoiceNumber}</span> },
              { head: t.method, cell: (p) => (p.method ? <span lang="en" className="inline-block first-letter:uppercase">{p.method}</span> : "–") },
              { head: t.status, cell: (p) => <PatientStatus kind="payment" value={p.status} /> },
              {
                head: t.amount,
                end: true,
                cell: (p) => (
                  <span className="block">
                    {p.amount !== null && p.currency !== "INR" ? money(p.amount, p.currency, locale) : money(p.amountInr, "INR", locale)}
                    {p.refundedInr > 0 && <span className="block text-slate">{fill(t.refunded, { amount: money(p.refundedInr, "INR", locale) })}</span>}
                    {p.refundPending && <span className="block text-slate">{t.refunding}</span>}
                  </span>
                ),
              },
            ]}
          />
        )}
      </Loaded>
    </section>
  );
}

export function Invoices() {
  const t = useMessages("patient").invoices;
  const types = useMessages("workspace").invoiceTypes;
  const when = useWhen();
  const query = useApi<PageResponse<InvoiceView>>("/patient/invoices", { params: { size: 100 } });
  return (
    <>
      <PageHead title={t.title} text={t.text} />
      <div className="space-y-12">
        <Loaded query={query}>
          {({ items }) => (
            <DataTable
              label={t.title}
              rows={items}
              href={(i) => `/patient/invoices/${i.id}`}
              empty={<Empty title={t.none} text={t.noneText} />}
              columns={[
                { head: t.number, cell: (i) => <span dir="ltr">{i.number}</span> },
                {
                  head: t.subject,
                  cell: (i) => (
                    <span>
                      {types[i.type]}
                      {i.hospitalName && <span className="block text-slate">{i.hospitalName}</span>}
                    </span>
                  ),
                },
                {
                  head: t.due,
                  cell: (i) => (
                    <span>
                      {when.date(i.dueDate)}
                      {i.overdue && <span className="block font-medium text-red-700">{t.overdue}</span>}
                    </span>
                  ),
                },
                { head: t.status, cell: (i) => <PatientStatus kind="invoice" value={i.status} /> },
                { head: t.amount, end: true, cell: (i) => <Amount value={i.totalInr} converted={i.total} currency={i.rate.currency} /> },
              ]}
            />
          )}
        </Loaded>
        <Payments />
      </div>
    </>
  );
}

/** The payment page of a provider leads back to the invoice. Whether the money has arrived is asked at the provider, not read from the address. */
function useReturnFromProvider() {
  const t = useMessages("patient").invoices;
  const url = useUrlState();
  const refresh = useRefresh();
  const errorText = useErrorText();
  const asked = useRef("");
  const payment = url.get("payment");
  useEffect(() => {
    if (!payment || asked.current === payment) return;
    asked.current = payment;
    const left = url.get("cancelled") === "1";
    const say: Record<PaymentStatus, () => void> = {
      CAPTURED: () => toast.success(t.paid),
      FAILED: () => toast.error(t.failed),
      CREATED: () => toast.info(left ? t.left : t.processing),
      AUTHORIZED: () => toast.info(t.processing),
      PARTIALLY_REFUNDED: () => {},
      REFUNDED: () => {},
    };
    api
      .post<PaymentView>(`/patient/payments/${encodeURIComponent(payment)}/refresh`)
      .then(async (p) => {
        await refresh();
        say[p.status]();
      })
      .catch((e) => toast.error(errorText(e)))
      .finally(() => url.set({ payment: "", cancelled: "" }));
  });
}

export function InvoiceDetail({ id }: { id: string }) {
  const t = useMessages("patient").invoices;
  const types = useMessages("workspace").invoiceTypes;
  const when = useWhen();
  useReturnFromProvider();
  const query = useApi<InvoiceView>(`/invoices/${id}`, { refresh: 30_000 });
  return (
    <Loaded query={query}>
      {(i) => {
        const open = i.outstandingInr > 0 && (i.status === "ISSUED" || i.status === "PARTIALLY_PAID");
        return (
          <>
            <PageHead
              back={{ href: "/patient/invoices", label: t.back }}
              title={
                <>
                  {t.number} <span dir="ltr">{i.number}</span>
                </>
              }
              text={i.hospitalName ? `${types[i.type]}, ${i.hospitalName}` : types[i.type]}
            >
              <PdfButton path={`/invoices/${i.id}/pdf`} />
            </PageHead>
            <div className="space-y-6">
              <Panel>
                <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
                  <div>
                    <PatientStatus kind="invoice" value={i.status} className="text-base font-semibold" />
                    {open && (
                      <p className="mt-2 text-slate">
                        {t.due}: {when.date(i.dueDate)}
                        {i.overdue && <span className="font-medium text-red-700"> ({t.overdue})</span>}
                      </p>
                    )}
                    {open && i.type === "HOSPITAL" && <p className="mt-2 max-w-xl leading-7 text-slate">{t.hospitalNote}</p>}
                  </div>
                  {open && i.payableOnline && <PayDialog invoice={i} />}
                </div>
              </Panel>
              <Panel>
                <InvoiceSheet invoice={i} />
              </Panel>
              <Payments invoiceId={i.id} />
            </div>
          </>
        );
      }}
    </Loaded>
  );
}
