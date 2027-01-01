package com.carevoyage.payment.gateway;

import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.payment.entity.Payment;
import com.carevoyage.payment.entity.PaymentProvider;
import com.carevoyage.payment.entity.RefundStatus;
import com.carevoyage.payment.gateway.PaymentGateway.GatewayOrder;
import com.carevoyage.payment.gateway.PaymentGateway.GatewayRefund;

import com.stripe.StripeClient;
import com.stripe.exception.InvalidRequestException;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.exception.StripeException;
import com.stripe.model.Account;
import com.stripe.model.Refund;
import com.stripe.model.checkout.Session;
import com.stripe.net.RequestOptions;
import com.stripe.net.Webhook;
import com.stripe.param.RefundCreateParams;
import com.stripe.param.checkout.SessionCreateParams;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.Nullable;
import org.springframework.context.annotation.Condition;
import org.springframework.context.annotation.ConditionContext;
import org.springframework.context.annotation.Conditional;
import org.springframework.core.type.AnnotatedTypeMetadata;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.Locale;

/** Stripe with the payment page on its own website. Card numbers never reach this platform. */
@Slf4j
@Component
@Conditional(StripeGateway.HasKey.class)
public class StripeGateway implements PaymentGateway {
    private static final Duration PAGE_IS_OPEN = Duration.ofHours(2);
    private static final long SIGNATURE_IS_VALID_SECONDS = 300;

    static class HasKey implements Condition {
        @Override
        public boolean matches(ConditionContext context, AnnotatedTypeMetadata metadata) {
            return StringUtils.hasText(context.getEnvironment().getProperty("carevoyage.payments.stripe-secret-key"));
        }
    }

    private interface Request<T> {
        T send() throws StripeException;
    }

    private final CareVoyageProperties properties;
    private final JsonMapper json;
    private final Clock clock;
    private final StripeClient client;

    public StripeGateway(CareVoyageProperties properties, JsonMapper json, Clock clock) {
        CareVoyageProperties.Payments config = properties.payments();
        if (!StringUtils.hasText(config.stripeWebhookSecret())) {
            throw new IllegalStateException("STRIPE_WEBHOOK_SECRET is required together with STRIPE_SECRET_KEY");
        }
        if (config.stripeTestMode()) {
            log.warn("Stripe is in test mode. Invoices are marked as paid although no money moves");
        } else if (properties.demo().enabled()) {
            throw new IllegalStateException("Demo data and real money do not go together. Use a test key of Stripe, it begins with sk_test_ or rk_test_");
        }
        this.properties = properties;
        this.json = json;
        this.clock = clock;
        StripeClient.StripeClientBuilder builder = StripeClient.builder().setApiKey(config.stripeSecretKey()).setConnectTimeout(5_000).setReadTimeout(15_000).setMaxNetworkRetries(1);
        if (StringUtils.hasText(config.stripeBaseUrl())) {
            builder.setApiBase(config.stripeBaseUrl());
        }
        this.client = builder.build();
    }

    @Override
    public PaymentProvider provider() {
        return PaymentProvider.STRIPE;
    }

    @Override
    public @Nullable String publicKey() {
        return null;
    }

    @Override
    public boolean testMode() {
        return properties.payments().stripeTestMode();
    }

    @Override
    public String checkAccount() {
        Account account = call(() -> client.v1().accounts().retrieveCurrent());
        return (Boolean.TRUE.equals(account.getChargesEnabled()) ? "The account may take payments" : "Stripe has not approved this account for payments yet")
                + ". Country " + account.getCountry() + ", settlement in " + String.valueOf(account.getDefaultCurrency()).toUpperCase(Locale.ROOT);
    }

    /** Name and email of the patient stay here, Stripe asks for them on its own page. Exports from India need name, billing address and the name of the service. */
    @Override
    public GatewayOrder createOrder(Payment payment, String description) {
        String back = properties.publicUrl() + "/patient/invoices/" + payment.getInvoiceId() + "?payment=" + payment.getId();
        SessionCreateParams params = SessionCreateParams.builder().setMode(SessionCreateParams.Mode.PAYMENT).setClientReferenceId(payment.getReference())
                .setSuccessUrl(back).setCancelUrl(back + "&cancelled=1").setExpiresAt(clock.instant().plus(PAGE_IS_OPEN).getEpochSecond())
                // The platform shows its own conversion. A second one on the payment page would change the agreed amount
                .setAdaptivePricing(SessionCreateParams.AdaptivePricing.builder().setEnabled(false).build())
                .setBillingAddressCollection(SessionCreateParams.BillingAddressCollection.REQUIRED)
                .setPaymentIntentData(SessionCreateParams.PaymentIntentData.builder().setDescription(description).putMetadata("reference", payment.getReference()).build())
                .addLineItem(SessionCreateParams.LineItem.builder().setQuantity(1L).setPriceData(SessionCreateParams.LineItem.PriceData.builder()
                        .setCurrency(payment.getChargeCurrency().toLowerCase(Locale.ROOT)).setUnitAmount(payment.getChargeAmountMinor())
                        .setProductData(SessionCreateParams.LineItem.PriceData.ProductData.builder().setName(description).build()).build()).build()).build();
        Session session = call(() -> client.v1().checkout().sessions().create(params, once("order-" + payment.getId())));
        return new GatewayOrder(session.getId(), session.getUrl());
    }

    /** The page of Stripe hands nothing to the browser that could be checked. The result comes from Stripe itself. */
    @Override
    public boolean verifyCheckout(String orderId, String paymentId, String signature) {
        return false;
    }

    @Override
    public GatewayRefund refund(String paymentId, long amountMinor, String reference) {
        RefundCreateParams params = RefundCreateParams.builder().setPaymentIntent(paymentId).setAmount(amountMinor).putMetadata("reference", reference).build();
        return refund(call(() -> client.v1().refunds().create(params, once("refund-" + reference))));
    }

    @Override
    public GatewayRefund lookUpRefund(String refundId) {
        return refund(call(() -> client.v1().refunds().retrieve(refundId)));
    }

    @Override
    public List<GatewayEvent> lookUp(String orderId) {
        Session s = call(() -> client.v1().checkout().sessions().retrieve(orderId));
        GatewayEventType type = switch (String.valueOf(s.getStatus())) {
            case "complete" -> paid(s.getPaymentStatus());
            case "expired" -> GatewayEventType.PAYMENT_EXPIRED;
            default -> null;
        };
        return type == null ? List.of() : List.of(new GatewayEvent("lookup-" + orderId + "-" + type, type, "reconciliation", orderId, s.getPaymentIntent(), null, s.getAmountTotal(),
                String.valueOf(s.getCurrency()).toUpperCase(Locale.ROOT), method(s.getPaymentMethodTypes()), null));
    }

    @Override
    public void close(String orderId) {
        try {
            client.v1().checkout().sessions().expire(orderId);
        } catch (StripeException e) {
            // Already paid or already closed. The webhook or the reconciliation tells which
            log.info("The payment page {} could not be closed: {}", orderId, e.getCode());
        }
    }

    @Override
    public GatewayEvent verifyAndParse(byte[] body, @Nullable String signature, @Nullable String eventId) {
        try {
            Webhook.Signature.verifyHeader(new String(body, StandardCharsets.UTF_8), signature == null ? "" : signature, properties.payments().stripeWebhookSecret(), SIGNATURE_IS_VALID_SECONDS);
        } catch (SignatureVerificationException | RuntimeException e) {
            // The library does not expect a header that was made up
            throw PaymentGateway.wrongSignature();
        }
        JsonNode event = json.readTree(body);
        JsonNode o = event.path("data").path("object");
        String type = event.path("type").asString("");
        GatewayEventType meaning = switch (type) {
            case "checkout.session.completed" -> paid(o.path("payment_status").asString(""));
            case "checkout.session.async_payment_succeeded" -> GatewayEventType.PAYMENT_CAPTURED;
            case "checkout.session.async_payment_failed" -> GatewayEventType.PAYMENT_FAILED;
            case "checkout.session.expired" -> GatewayEventType.PAYMENT_EXPIRED;
            case "refund.updated", "refund.failed" -> switch (refundStatus(o.path("status").asString(""))) {
                case COMPLETED -> GatewayEventType.REFUND_PROCESSED;
                case FAILED -> GatewayEventType.REFUND_FAILED;
                default -> GatewayEventType.OTHER;
            };
            default -> GatewayEventType.OTHER;
        };
        boolean refund = type.startsWith("refund.");
        List<String> methods = o.path("payment_method_types").valueStream().map(m -> m.asString("")).toList();
        return new GatewayEvent(event.path("id").asString(""), meaning, type, refund ? null : text(o, "id"), text(o, "payment_intent"), refund ? text(o, "id") : null,
                o.path(refund ? "amount" : "amount_total").asLong(0), o.path("currency").asString("").toUpperCase(Locale.ROOT), method(methods), null);
    }

    /** A bank debit is finished days later. Until then the payment is only announced. */
    private static GatewayEventType paid(String paymentStatus) {
        return "paid".equals(paymentStatus) ? GatewayEventType.PAYMENT_CAPTURED : GatewayEventType.PAYMENT_AUTHORIZED;
    }

    private static GatewayRefund refund(Refund r) {
        return new GatewayRefund(r.getId(), refundStatus(String.valueOf(r.getStatus())));
    }

    private static RefundStatus refundStatus(String status) {
        return switch (status) {
            case "succeeded" -> RefundStatus.COMPLETED;
            case "failed", "canceled" -> RefundStatus.FAILED;
            default -> RefundStatus.PROCESSING;
        };
    }

    /** The page offers several methods and the event does not say which one was used. */
    private static String method(@Nullable List<String> offered) {
        return offered != null && offered.size() == 1 ? offered.getFirst() : "Stripe";
    }

    private static @Nullable String text(JsonNode node, String field) {
        String value = node.path(field).asString("");
        return value.isEmpty() ? null : value;
    }

    private static RequestOptions once(String key) {
        return RequestOptions.builder().setIdempotencyKey(key).build();
    }

    private static <T> T call(Request<T> request) {
        try {
            return request.send();
        } catch (InvalidRequestException e) {
            log.warn("Stripe refused a request: {}, {}", e.getCode(), e.getParam());
            throw PaymentGateway.refused();
        } catch (StripeException e) {
            log.error("Stripe did not answer as expected: {}, status {}", e.getClass().getSimpleName(), e.getStatusCode());
            throw PaymentGateway.unavailable();
        }
    }
}
