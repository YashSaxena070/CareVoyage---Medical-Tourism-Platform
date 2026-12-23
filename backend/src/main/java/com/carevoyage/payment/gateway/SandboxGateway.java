package com.carevoyage.payment.gateway;

import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.payment.entity.Payment;
import com.carevoyage.payment.entity.PaymentProvider;
import com.carevoyage.payment.gateway.PaymentGateway.GatewayRefund;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Test gateway without real money. It signs its events like a real one, so that the webhook path is exercised in development. */
@Component
@Profile("!prod")
@ConditionalOnProperty(name = "carevoyage.payments.provider", havingValue = "sandbox")
@RequiredArgsConstructor
public class SandboxGateway implements PaymentGateway {
    public record SignedEvent(byte[] body, String signature, String eventId) {
    }

    private final CareVoyageProperties properties;
    private final RazorpayFormat format;
    private final JsonMapper json;

    @Override
    public PaymentProvider provider() {
        return PaymentProvider.SANDBOX;
    }

    @Override
    public String publicKey() {
        return "sandbox";
    }

    @Override
    public String createOrder(String reference, long amountMinor, String currency) {
        return "order_sbx_" + HexFormat.of().formatHex(Hashing.randomBytes(10));
    }

    @Override
    public boolean verifyCheckout(String orderId, String paymentId, String signature) {
        return Hashing.constantTimeEquals(Hashing.hmacSha256Hex(properties.payments().webhookSecret(), (orderId + "|" + paymentId).getBytes(StandardCharsets.UTF_8)), signature);
    }

    @Override
    public GatewayRefund refund(String paymentId, long amountMinor, String reference) {
        return new GatewayRefund("rfnd_sbx_" + HexFormat.of().formatHex(Hashing.randomBytes(10)), true);
    }

    @Override
    public List<GatewayEvent> lookUp(String orderId) {
        return List.of();
    }

    @Override
    public GatewayEvent verifyAndParse(byte[] body, String signature, String eventId) {
        if (signature == null || !Hashing.constantTimeEquals(sign(body), signature)) {
            throw ApiException.unauthorized("INVALID_SIGNATURE", "The webhook signature is not valid.");
        }
        return format.read(body, eventId);
    }

    /** Builds the event a real gateway would send after the customer finished or abandoned the payment. */
    public SignedEvent event(Payment p, boolean success) {
        Map<String, Object> entity = new LinkedHashMap<>();
        entity.put("id", "pay_sbx_" + HexFormat.of().formatHex(Hashing.randomBytes(10)));
        entity.put("order_id", p.getProviderOrderId());
        entity.put("amount", p.getChargeAmountMinor());
        entity.put("currency", p.getChargeCurrency());
        entity.put("method", "test card");
        entity.put("status", success ? "captured" : "failed");
        if (!success) {
            entity.put("error_description", "The test payment was declined");
        }
        byte[] body = json.writeValueAsBytes(Map.of("event", success ? "payment.captured" : "payment.failed", "payload", Map.of("payment", Map.of("entity", entity))));
        return new SignedEvent(body, sign(body), "evt_sbx_" + HexFormat.of().formatHex(Hashing.randomBytes(10)));
    }

    private String sign(byte[] body) {
        return Hashing.hmacSha256Hex(properties.payments().webhookSecret(), body);
    }
}
