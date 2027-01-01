package com.carevoyage.payment.gateway;

import com.carevoyage.common.error.ApiException;
import com.carevoyage.payment.entity.Payment;
import com.carevoyage.payment.entity.PaymentProvider;
import com.carevoyage.payment.entity.RefundStatus;

import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;

import java.util.List;

/** One payment company. The amounts are in the smallest unit of the currency. */
public interface PaymentGateway {
    /** checkoutUrl is the payment page of the provider. Without it the website opens the provider's window. */
    record GatewayOrder(String orderId, @Nullable String checkoutUrl) {
    }

    /** status is PROCESSING, COMPLETED or FAILED. */
    record GatewayRefund(String refundId, RefundStatus status) {
    }

    PaymentProvider provider();

    /** Key the browser needs to open the payment window. Not a secret. */
    @Nullable String publicKey();

    /** Without real money. */
    boolean testMode();

    /** Asks the provider whether the key works and the account may take payments. */
    String checkAccount();

    GatewayOrder createOrder(Payment payment, String description);

    /** Checks the signature the browser hands over after checkout. It proves the payment belongs to the order, not that it was captured. */
    boolean verifyCheckout(String orderId, String paymentId, String signature);

    GatewayRefund refund(String paymentId, long amountMinor, String reference);

    GatewayRefund lookUpRefund(String refundId);

    /** Asks the provider what happened to an order. Used when a webhook got lost. */
    List<GatewayEvent> lookUp(String orderId);

    /** Makes an order that was replaced by another one unusable, if the provider can do that. */
    default void close(String orderId) {
    }

    /** Verifies the signature over the raw body before anything is parsed. */
    GatewayEvent verifyAndParse(byte[] body, @Nullable String signature, @Nullable String eventId);

    /** Trying again would not help. */
    static ApiException refused() {
        return ApiException.conflict("GATEWAY_REFUSED", "The payment provider refused this, for example because the amount is above its limit. No money was moved. "
                + "Another way to pay can be arranged, for example a bank transfer.");
    }

    static ApiException unavailable() {
        return new ApiException(HttpStatus.BAD_GATEWAY, "GATEWAY_UNAVAILABLE", "The payment service is not available right now. No money was taken. Please try again in a few minutes.");
    }

    static ApiException wrongSignature() {
        return ApiException.unauthorized("INVALID_SIGNATURE", "The webhook signature is not valid.");
    }
}
