package com.carevoyage.payment.gateway;

import com.carevoyage.common.crypto.Hashing;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Reads webhook bodies in Razorpay's format. The sandbox speaks the same format, so both take the same path. */
@Component
@RequiredArgsConstructor
public class RazorpayFormat {
    private final JsonMapper json;

    public GatewayEvent read(byte[] body, String eventId) {
        JsonNode root = json.readTree(body);
        String type = root.path("event").asString("");
        JsonNode refund = root.path("payload").path("refund").path("entity");
        JsonNode payment = root.path("payload").path("payment").path("entity");
        // Older webhooks carry no event ID header. The body hash is as unique and survives redelivery.
        String id = StringUtils.hasText(eventId) ? eventId : Hashing.sha256Hex(body);
        return switch (type) {
            case "payment.authorized" -> payment(id, GatewayEventType.PAYMENT_AUTHORIZED, type, payment);
            case "payment.captured" -> payment(id, GatewayEventType.PAYMENT_CAPTURED, type, payment);
            case "payment.failed" -> payment(id, GatewayEventType.PAYMENT_FAILED, type, payment);
            case "refund.processed" -> refund(id, GatewayEventType.REFUND_PROCESSED, type, refund);
            case "refund.failed" -> refund(id, GatewayEventType.REFUND_FAILED, type, refund);
            default -> new GatewayEvent(id, GatewayEventType.OTHER, type, null, null, null, 0, null, null, null);
        };
    }

    public GatewayEvent payment(String id, GatewayEventType type, String rawType, JsonNode p) {
        return new GatewayEvent(id, type, rawType, text(p, "order_id"), text(p, "id"), null, p.path("amount").asLong(0), text(p, "currency"), text(p, "method"), text(p, "error_description"));
    }

    private GatewayEvent refund(String id, GatewayEventType type, String rawType, JsonNode r) {
        return new GatewayEvent(id, type, rawType, null, text(r, "payment_id"), text(r, "id"), r.path("amount").asLong(0), text(r, "currency"), null, null);
    }

    private static String text(JsonNode node, String field) {
        String value = node.path(field).asString("");
        return value.isEmpty() ? null : value;
    }
}
