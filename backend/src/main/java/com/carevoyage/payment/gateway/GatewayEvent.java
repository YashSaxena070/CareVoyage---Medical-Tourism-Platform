package com.carevoyage.payment.gateway;

/** A verified message from the gateway in the platform's own words. */
public record GatewayEvent(String eventId, GatewayEventType type, String rawType, String orderId, String paymentId, String refundId, long amountMinor, String currency,
                           String method, String failureReason) {
}
