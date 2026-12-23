package com.carevoyage.payment.gateway;

import com.carevoyage.payment.entity.PaymentProvider;

import java.util.List;

/** Port to a payment provider. Card details are entered on the provider's page and never reach this application. */
public interface PaymentGateway {
    record GatewayRefund(String refundId, boolean completed) {
    }

    PaymentProvider provider();

    /** Key the browser needs to open the payment window. Not a secret. */
    String publicKey();

    /** Returns the gateway's order ID. */
    String createOrder(String reference, long amountMinor, String currency);

    /** Checks the signature the browser hands over after checkout. It proves the payment belongs to the order, not that it was captured. */
    boolean verifyCheckout(String orderId, String paymentId, String signature);

    GatewayRefund refund(String paymentId, long amountMinor, String reference);

    /** Asks the provider what happened to an order. Used when a webhook got lost. */
    List<GatewayEvent> lookUp(String orderId);

    /** Verifies the signature over the raw body before anything is parsed. */
    GatewayEvent verifyAndParse(byte[] body, String signature, String eventId);
}
