import { screen, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InvoiceDetail } from "@/features/patient/invoices";
import { fill } from "@/i18n/text";
import type { InvoiceView, PaymentOption, PaymentOrder, RateView } from "@/types/api";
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
  paymentId: "pay1", reference: "PAY-1", provider: "SANDBOX", orderId: "order_1", checkoutUrl: null, publicKey: null, amountInr: 17700, currency: "GBP", amount: 148.68, amountMinor: 14868, rate: rate("GBP", 0.0084), description: "INV-2026-00001",
};

function open(routes: Record<string, unknown> = {}) {
  const server = backend({
    "GET /invoices/i1": invoice,
    "GET /patient/payments": { items: [], page: 0, size: 50, totalItems: 0, totalPages: 0 },
    "GET /patient/profile": { preferredCurrency: "GBP" },
    "GET /patient/payment-options": [{ currency: "INR", providers: ["RAZORPAY"] }, { currency: "GBP", providers: ["STRIPE", "RAZORPAY"] }, { currency: "USD", providers: ["RAZORPAY"] }] satisfies PaymentOption[],
    "POST /patient/invoices/i1/pay": order,
    ...routes,
  });
  return { server, ...show(<InvoiceDetail id="i1" />, { as: account() }) };
}

interface CheckoutOptions {
  handler: (result: { razorpay_payment_id: string; razorpay_signature: string }) => void;
  modal: { ondismiss: () => void };
}
/** Plays the window of Razorpay, which lies above the page. The answer lists the options of every opened window. */
function razorpay() {
  const windows: CheckoutOptions[] = [];
  vi.stubGlobal(
    "Razorpay",
    class {
      constructor(private options: CheckoutOptions) {}
      open() {
        windows.push(this.options);
      }
    },
  );
  return windows;
}
afterEach(() => vi.unstubAllGlobals());

describe("paying an invoice", () => {
  it("names the exact amount, the rate and its source before anything is charged", async () => {
    const { user, server } = open({ "POST /patient/payments/pay1/sandbox": { status: "CAPTURED" } });
    await user.click(await screen.findByRole("button", { name: t.pay }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("combobox", { name: t.currency })).toHaveValue("GBP");
    await user.click(within(dialog).getByRole("button", { name: t.next }));
    expect(await within(dialog).findByText(fill(t.charge, { amount: "£148.68" }))).toBeInTheDocument();
    expect(dialog).toHaveTextContent("₹17,700");
    expect(dialog).toHaveTextContent("Test rates");
    expect(dialog).toHaveTextContent(t.test);
    expect(server.to("POST /patient/invoices/i1/pay")[0].body).toEqual({ currency: "GBP", provider: "STRIPE" });

    expect(dialog.querySelectorAll("input"), "card details belong to the payment provider").toHaveLength(0);
    await user.click(within(dialog).getByRole("button", { name: t.testSuccess }));
    await expect.poll(() => screen.queryByRole("dialog")).toBeNull();
    expect(server.to("POST /patient/payments/pay1/sandbox")).toHaveLength(1);
  });

  it("steps aside for the window of the provider and comes back when nothing was paid", async () => {
    const windows = razorpay();
    const { user, server } = open({
      "POST /patient/invoices/i1/pay": { ...order, provider: "RAZORPAY", publicKey: "rzp_test_1" },
      "POST /patient/payments/pay1/confirm": { status: "CAPTURED" },
    });
    await user.click(await screen.findByRole("button", { name: t.pay }));
    await user.click(await screen.findByRole("button", { name: t.next }));
    await user.click(await screen.findByRole("button", { name: t.toProvider }));
    await expect.poll(() => windows.length).toBe(1);
    expect(windows[0]).toMatchObject({ key: "rzp_test_1", order_id: "order_1", amount: 14868, currency: "GBP" });
    // An open dialog blocks every click outside of it
    await expect.poll(() => screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.pointerEvents).not.toBe("none");

    windows[0].modal.ondismiss();
    await user.click(await screen.findByRole("button", { name: t.toProvider }));
    await expect.poll(() => windows.length).toBe(2);
    windows[1].handler({ razorpay_payment_id: "pay_1", razorpay_signature: "signed" });
    await expect.poll(() => server.to("POST /patient/payments/pay1/confirm").length).toBe(1);
    expect(server.to("POST /patient/payments/pay1/confirm")[0].body).toEqual({ providerPaymentId: "pay_1", signature: "signed" });
    await expect.poll(() => screen.queryByRole("dialog")).toBeNull();
  });

  it("explains in the dialog when the provider cannot confirm the payment", async () => {
    const windows = razorpay();
    const { user } = open({
      "POST /patient/invoices/i1/pay": { ...order, provider: "RAZORPAY", publicKey: "rzp_test_1" },
      "POST /patient/payments/pay1/confirm": refuse(400, "INVALID_SIGNATURE", "The payment could not be verified."),
    });
    await user.click(await screen.findByRole("button", { name: t.pay }));
    await user.click(await screen.findByRole("button", { name: t.next }));
    await user.click(await screen.findByRole("button", { name: t.toProvider }));
    await expect.poll(() => windows.length).toBe(1);
    windows[0].handler({ razorpay_payment_id: "pay_1", razorpay_signature: "forged" });
    expect(await screen.findByRole("alert")).toHaveTextContent("The payment could not be verified.");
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

  it("leads to the page of the other provider and shows its name first", async () => {
    const { user, server } = open({ "POST /patient/invoices/i1/pay": { ...order, provider: "STRIPE", checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_1" } });
    await user.click(await screen.findByRole("button", { name: t.pay }));
    const provider = await screen.findByRole("combobox", { name: t.provider });
    expect(within(provider).getAllByRole("option").map((o) => o.textContent)).toEqual(["Stripe", "Razorpay"]);
    await user.selectOptions(screen.getByRole("combobox", { name: t.currency }), "USD");
    expect(screen.queryByRole("combobox", { name: t.provider }), "one provider is no choice").toBeNull();
    await user.selectOptions(screen.getByRole("combobox", { name: t.currency }), "GBP");
    await user.click(screen.getByRole("button", { name: t.next }));
    expect(await screen.findByText(fill(t.leave, { provider: "Stripe" }))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t.toProvider })).toHaveAttribute("href", "https://checkout.stripe.com/c/pay/cs_test_1");
    expect(server.to("POST /patient/invoices/i1/pay")[0].body).toEqual({ currency: "GBP", provider: "STRIPE" });
  });

  it("repeats a request under the same key, so that a lost answer never starts a second payment", async () => {
    let answers = 0;
    const { user, server } = open({ "POST /patient/invoices/i1/pay": () => (answers++ === 0 ? refuse(502, "GATEWAY_UNAVAILABLE", "No answer.") : order) });
    await user.click(await screen.findByRole("button", { name: t.pay }));
    await user.click(await screen.findByRole("button", { name: t.next }));
    await screen.findByRole("alert");
    await user.click(screen.getByRole("button", { name: t.next }));
    await expect.poll(() => server.to("POST /patient/invoices/i1/pay").length).toBe(2);
    const keys = server.to("POST /patient/invoices/i1/pay").map((c) => c.headers["Idempotency-Key"]);
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(keys[1]).toBe(keys[0]);
  });

  it.each([
    ["?payment=pay1", "CAPTURED", t.paid],
    ["?payment=pay1&cancelled=1", "CREATED", t.left],
    ["?payment=pay1", "CREATED", t.processing],
    ["?payment=pay1", "FAILED", t.failed],
  ])("asks the provider after the return with %s and %s", async (search, status, text) => {
    window.history.replaceState(null, "", `/patient/invoices/i1${search}`);
    const said = [vi.spyOn(toast, "success"), vi.spyOn(toast, "info"), vi.spyOn(toast, "error")];
    const { server } = open({ "POST /patient/payments/pay1/refresh": { status } });
    await expect.poll(() => said.flatMap((s) => s.mock.calls).map(([message]) => message)).toEqual([text]);
    expect(server.to("POST /patient/payments/pay1/refresh")).toHaveLength(1);
    expect(window.location.search, "a reload must not ask again").toBe("");
    said.forEach((s) => s.mockRestore());
    window.history.replaceState(null, "", "/");
  });

  it("offers no payment for an invoice that is settled", async () => {
    open({ "GET /invoices/i1": { ...invoice, status: "PAID", paidInr: 17700, outstandingInr: 0 } });
    await screen.findByText("Coordination of your treatment");
    expect(screen.queryByRole("button", { name: t.pay })).not.toBeInTheDocument();
  });
});
