import { api } from "@/lib/api";
import type { PaymentOrder, PaymentView } from "@/types/api";

interface RazorpayResult {
  razorpay_payment_id: string;
  razorpay_signature: string;
}
interface RazorpayWindow {
  open: () => void;
  on: (event: "payment.failed", handler: () => void) => void;
}
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayWindow;
  }
}

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

export function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error("The payment page could not be loaded."));
    };
    document.head.append(script);
  });
}

/**
 * Opens the window of the payment provider. Card details are typed there and never reach CareVoyage.
 * The answer is null when the patient closes the window without paying.
 */
export async function openCheckout(order: PaymentOrder, payer: { name: string; email: string }) {
  await loadCheckout();
  return new Promise<PaymentView | null>((resolve, reject) => {
    const checkout = new window.Razorpay!({
      key: order.publicKey,
      order_id: order.orderId,
      amount: order.amountMinor,
      currency: order.currency,
      name: "CareVoyage",
      description: order.description,
      prefill: payer,
      // Nobody has to decide whether the provider may keep the card
      remember_customer: false,
      theme: { color: "#0f766e" },
      handler: (result: RazorpayResult) => {
        api
          .post<PaymentView>(`/patient/payments/${order.paymentId}/confirm`, { providerPaymentId: result.razorpay_payment_id, signature: result.razorpay_signature })
          .then(resolve, reject);
      },
      modal: { ondismiss: () => resolve(null) },
    });
    checkout.open();
  });
}
