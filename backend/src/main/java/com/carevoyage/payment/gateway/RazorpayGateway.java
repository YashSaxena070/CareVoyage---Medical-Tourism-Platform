package com.carevoyage.payment.gateway;

import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.payment.entity.Payment;
import com.carevoyage.payment.entity.PaymentProvider;
import com.carevoyage.payment.entity.RefundStatus;
import com.carevoyage.payment.gateway.PaymentGateway.GatewayOrder;
import com.carevoyage.payment.gateway.PaymentGateway.GatewayRefund;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.databind.JsonNode;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Supplier;

@Slf4j
@Component
@ConditionalOnProperty(name = "carevoyage.payments.provider", havingValue = "razorpay")
public class RazorpayGateway implements PaymentGateway {
    /** Nobody here captures payments by hand, so this must not depend on a setting of the account. The time is in minutes. */
    private static final Map<String, Object> CAPTURE = Map.of("capture", "automatic", "capture_options",
            Map.of("automatic_expiry_period", Duration.ofDays(3).toMinutes(), "refund_speed", "normal"));

    private final CareVoyageProperties.Payments config;
    private final RazorpayFormat format;
    private final RestClient client;

    public RazorpayGateway(CareVoyageProperties properties, RazorpayFormat format, RestClient.Builder http) {
        this.config = properties.payments();
        if (!StringUtils.hasText(config.razorpayKeyId()) || !StringUtils.hasText(config.razorpayKeySecret())) {
            throw new IllegalStateException("RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are required for PAYMENT_PROVIDER=razorpay");
        }
        if (config.razorpayTestMode()) {
            log.warn("Razorpay is in test mode. Invoices are marked as paid although no money moves");
        } else if (properties.demo().enabled()) {
            throw new IllegalStateException("Demo data and real money do not go together. Use a test key of Razorpay, it begins with rzp_test_");
        }
        this.format = format;
        SimpleClientHttpRequestFactory requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(Duration.ofSeconds(5));
        requests.setReadTimeout(Duration.ofSeconds(15));
        this.client = http.requestFactory(requests).baseUrl(config.razorpayBaseUrl()).defaultHeaders(h -> h.setBasicAuth(config.razorpayKeyId(), config.razorpayKeySecret())).build();
    }

    @Override
    public PaymentProvider provider() {
        return PaymentProvider.RAZORPAY;
    }

    @Override
    public String publicKey() {
        return config.razorpayKeyId();
    }

    @Override
    public boolean testMode() {
        return config.razorpayTestMode();
    }

    @Override
    public String checkAccount() {
        call(() -> client.get().uri("/v1/payments?count=1").retrieve().body(JsonNode.class));
        return "Razorpay accepts the key";
    }

    @Override
    public GatewayOrder createOrder(Payment payment, String description) {
        JsonNode order = call(() -> client.post().uri("/v1/orders").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("amount", payment.getChargeAmountMinor(), "currency", payment.getChargeCurrency(), "receipt", payment.getReference(), "payment", CAPTURE)).retrieve().body(JsonNode.class));
        return new GatewayOrder(order.path("id").asString(""), null);
    }

    @Override
    public boolean verifyCheckout(String orderId, String paymentId, String signature) {
        String expected = Hashing.hmacSha256Hex(config.razorpayKeySecret(), (orderId + "|" + paymentId).getBytes(StandardCharsets.UTF_8));
        return Hashing.constantTimeEquals(expected, signature);
    }

    @Override
    public GatewayRefund refund(String paymentId, long amountMinor, String reference) {
        JsonNode refund = call(() -> client.post().uri("/v1/payments/{id}/refund", paymentId).contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("amount", amountMinor, "receipt", reference)).retrieve().body(JsonNode.class));
        return refund(refund);
    }

    @Override
    public GatewayRefund lookUpRefund(String refundId) {
        return refund(call(() -> client.get().uri("/v1/refunds/{id}", refundId).retrieve().body(JsonNode.class)));
    }

    private static GatewayRefund refund(JsonNode r) {
        return new GatewayRefund(r.path("id").asString(""), switch (r.path("status").asString("")) {
            case "processed" -> RefundStatus.COMPLETED;
            case "failed" -> RefundStatus.FAILED;
            default -> RefundStatus.PROCESSING;
        });
    }

    @Override
    public List<GatewayEvent> lookUp(String orderId) {
        JsonNode page = call(() -> client.get().uri("/v1/orders/{id}/payments", orderId).retrieve().body(JsonNode.class));
        List<GatewayEvent> events = new ArrayList<>();
        for (JsonNode p : page.path("items")) {
            GatewayEventType type = switch (p.path("status").asString("")) {
                case "captured" -> GatewayEventType.PAYMENT_CAPTURED;
                case "authorized" -> GatewayEventType.PAYMENT_AUTHORIZED;
                case "failed" -> GatewayEventType.PAYMENT_FAILED;
                default -> GatewayEventType.OTHER;
            };
            events.add(format.payment("lookup-" + p.path("id").asString("") + "-" + type, type, "reconciliation", p));
        }
        return events;
    }

    @Override
    public GatewayEvent verifyAndParse(byte[] body, String signature, String eventId) {
        if (signature == null || !Hashing.constantTimeEquals(Hashing.hmacSha256Hex(config.webhookSecret(), body), signature)) {
            throw PaymentGateway.wrongSignature();
        }
        return format.read(body, eventId);
    }

    private static JsonNode call(Supplier<JsonNode> request) {
        try {
            return Objects.requireNonNull(request.get());
        } catch (HttpClientErrorException.BadRequest e) {
            // Trying again would not help
            log.warn("The payment gateway refused a request: {}", e.getMessage());
            throw PaymentGateway.refused();
        } catch (RestClientException | NullPointerException e) {
            log.error("The payment gateway did not answer as expected: {}", e.getMessage());
            throw PaymentGateway.unavailable();
        }
    }
}
