import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InvoiceDetail } from "@/features/patient/invoices";
import { fill } from "@/i18n/text";
import type { InvoiceView, PaymentOrder, RateView } from "@/types/api";
import { DICTIONARIES, account, backend, refuse, show } from "../render";

const t = DICTIONARIES.en.patient.invoices;
const rate = (currency: string, value: number): RateView => ({ currency, rate: value, provider: "Test rates", fetchedAt: "2026-12-23T08:00:00Z", live: true });
const invoice = {
  id: "i1", number: "INV-2026-00001", type: "AGENCY_SERVICE", typeLabel: "Agency service fee", status: "ISSUED", patientId: "p1", patientName: "Ana Test", patientNumber: "CV-1", hospitalId: null, hospitalName: null,
  quotationReference: null, subtotalInr: 15000, taxInr: 2700, totalInr: 17700, paidInr: 0, outstandingInr: 17700, rate: rate("GBP", 0.0084), total: 148.68, outstanding: 148.68, dueDate: "2027-01-10", overdue: false,
  issuedAt: "2026-12-20T08:00:00Z", note: null, payableOnline: true, createdAt: "2026-12-20T08:00:00Z",
  items: [{ description: "Coordination of your treatment", quantity: 1, unitAmountInr: 15000, amountInr: 15000 }],
} as unknown as InvoiceView;
const order: PaymentOrder = {
  paymentId: "pay1", reference: "PAY-1", provider: "SANDBOX", orderId: "order_1", publicKey: null, amountInr: 17700, currency: "GBP", amount: 148.68, amountMinor: 14868, rate: rate("GBP", 0.0084), description: "INV-2026-00001",
};

function open(routes: Record<string, unknown> = {}) {
  const server = backend({
    "GET /invoices/i1": invoice,
    "GET /patient/payments": { items: [], page: 0, size: 50, totalItems: 0, totalPages: 0 },
    "GET /patient/profile": { preferredCurrency: "GBP" },
    "GET /public/currencies": [rate("INR", 1), rate("GBP", 0.0084), rate("USD", 0.0112)],
    "POST /patient/invoices/i1/pay": order,
    ...routes,
  });
  return { server, ...show(<InvoiceDetail id="i1" />, { as: account() }) };
}

describe("paying an invoice", () => {
  it("names the exact amount, the rate and its source before anything is charged", async () => {
    const { user, server } = open({ "POST /patient/payments/pay1/sandbox": { status: "CAPTURED" } });
    await user.click(await screen.findByRole("button", { name: t.pay }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("combobox")).toHaveValue("GBP");
    await user.click(within(dialog).getByRole("button", { name: t.next }));
    expect(await within(dialog).findByText(fill(t.charge, { amount: "£148.68" }))).toBeInTheDocument();
    expect(dialog).toHaveTextContent("₹17,700");
    expect(dialog).toHaveTextContent("Test rates");
    expect(dialog).toHaveTextContent(t.test);
    expect(server.to("POST /patient/invoices/i1/pay")[0].body).toEqual({ currency: "GBP" });

    expect(dialog.querySelectorAll("input"), "card details belong to the payment provider").toHaveLength(0);
    await user.click(within(dialog).getByRole("button", { name: t.testSuccess }));
    await expect.poll(() => screen.queryByRole("dialog")).toBeNull();
    expect(server.to("POST /patient/payments/pay1/sandbox")).toHaveLength(1);
  });

  it("lets the patient try again after a failure", async () => {
    const { user } = open({ "POST /patient/payments/pay1/sandbox": { status: "FAILED" } });
    await user.click(await screen.findByRole("button", { name: t.pay }));
    await user.click(await screen.findByRole("button", { name: t.next }));
    await user.click(await screen.findByRole("button", { name: t.testFailure }));
    expect(await screen.findByRole("alert")).toHaveTextContent(t.failed);
    expect(screen.getByRole("button", { name: t.next })).toBeEnabled();
  });

  it("explains when the provider cannot be reached", async () => {
    const { user } = open({ "POST /patient/invoices/i1/pay": refuse(502, "GATEWAY_UNAVAILABLE", "The payment provider does not answer.") });
    await user.click(await screen.findByRole("button", { name: t.pay }));
    await user.click(await screen.findByRole("button", { name: t.next }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The payment provider does not answer.");
  });

  it("offers no payment for an invoice that is settled", async () => {
    open({ "GET /invoices/i1": { ...invoice, status: "PAID", paidInr: 17700, outstandingInr: 0 } });
    await screen.findByText("Coordination of your treatment");
    expect(screen.queryByRole("button", { name: t.pay })).not.toBeInTheDocument();
  });
});
