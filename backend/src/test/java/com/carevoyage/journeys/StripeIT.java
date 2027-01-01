package com.carevoyage.journeys;

import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.support.Api;
import com.carevoyage.support.OutsideWorld.Answer;
import com.carevoyage.support.OutsideWorld.Call;
import com.carevoyage.support.Story;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** The second payment gateway: who may use it, what it learns, and what happens when it is wrong, late or away. */
class StripeIT extends OutsideTest {
    private static final String SESSIONS = "/stripe/v1/checkout/sessions";

    @BeforeEach
    void switchOn() {
        setting("payments.stripe_enabled", "true");
        WORLD.answer(SESSIONS, call -> {
            String id = "cs_test_T" + NUMBER.incrementAndGet();
            return new Answer(200, "{\"id\":\"" + id + "\",\"object\":\"checkout.session\",\"status\":\"open\",\"payment_status\":\"unpaid\",\"url\":\"https://checkout.stripe.com/c/pay/" + id + "\"}");
        });
        WORLD.answer("/stripe/v1/refunds", call -> new Answer(200, "{\"id\":\"re_T" + NUMBER.incrementAndGet() + "\",\"object\":\"refund\",\"status\":\"pending\"}"));
    }

    @AfterEach
    void switchOff() {
        setting("payments.stripe_enabled", "false");
        setting("payments.international_gateway", "STRIPE");
    }

    private Api.Reply setting(String key, String value) {
        return journey.staff("admin").put("/admin/settings/" + key, Map.of("value", value)).ok();
    }

    private static Map<String, Object> session(Api.Reply order, String paymentStatus) {
        return json("id", order.text("/orderId"), "object", "checkout.session", "status", "complete", "payment_status", paymentStatus, "payment_intent", "pi_" + order.text("/orderId"),
                "amount_total", order.at("/amountMinor").asLong(), "currency", order.text("/currency").toLowerCase(), "payment_method_types", List.of("card"));
    }

    private Api.Reply deliver(String type, Map<String, Object> object, String eventId, String secret, Instant signedAt) {
        byte[] body = JsonMapper.builder().build().writeValueAsBytes(json("id", eventId, "object", "event", "type", type, "data", Map.of("object", object)));
        byte[] signed = (signedAt.getEpochSecond() + "." + new String(body, StandardCharsets.UTF_8)).getBytes(StandardCharsets.UTF_8);
        return journey.visitor().header("Stripe-Signature", "t=" + signedAt.getEpochSecond() + ",v1=" + Hashing.hmacSha256Hex(secret, signed)).send("POST", "/webhooks/payments/stripe", body, "application/json");
    }

    private String deliver(String type, Map<String, Object> object) {
        return deliver(type, object, "evt_T" + NUMBER.incrementAndGet(), STRIPE_WEBHOOK_SECRET, Instant.now()).expect(200).text("/result");
    }

    @Test
    void anAdministratorDecidesWhichGatewayMayChargeWhat() {
        Api patient = journey.patient("Many Currencies").api();
        assertThat(patient.get("/patient/payment-options").ok().find("", "/currency", "GBP").path("providers").toString()).isEqualTo("[\"STRIPE\",\"RAZORPAY\"]");
        assertThat(patient.get("/patient/payment-options").ok().find("", "/currency", "INR").path("providers").toString()).as("payments in India stay with Razorpay").isEqualTo("[\"RAZORPAY\"]");
        assertThat(patient.get("/patient/payment-options").ok().find("", "/currency", "AED").path("providers").toString()).as("not on the list of the Stripe account").isEqualTo("[\"RAZORPAY\"]");
        setting("payments.international_gateway", "RAZORPAY");
        assertThat(patient.get("/patient/payment-options").ok().find("", "/currency", "GBP").path("providers").toString()).isEqualTo("[\"RAZORPAY\",\"STRIPE\"]");
        setting("payments.stripe_enabled", "false");
        assertThat(patient.get("/patient/payment-options").ok().raw()).as("off until the account is approved").doesNotContain("STRIPE");
        Api admin = journey.staff("admin");
        admin.put("/admin/settings/payments.stripe_currencies", Map.of("value", "USD,XYZ")).refused(400, "INVALID_SETTING");
        admin.put("/admin/settings/payments.international_gateway", Map.of("value", "PAYPAL")).refused(400, "INVALID_SETTING");

        setting("payments.razorpay_currencies", "INR");
        assertThat(patient.get("/patient/payment-options").ok().each("", "/currency")).as("no gateway, no currency").containsExactly("INR");
        Story story = journey.story("Only Rupees").chosen();
        story.api().post("/patient/invoices/" + issuedInvoice(story) + "/pay", Map.of("currency", "GBP")).refused(400, "CURRENCY_NOT_AVAILABLE");
        setting("payments.razorpay_currencies", "USD,GBP,EUR,CAD,AUD,AED,SAR");

        WORLD.answer("/stripe/v1/account", 200, "{\"id\":\"acct_T\",\"object\":\"account\",\"charges_enabled\":true,\"country\":\"GB\",\"default_currency\":\"gbp\"}");
        Api.Reply gateways = admin.get("/admin/payment-gateways").ok();
        assertThat(gateways.find("", "/provider", "STRIPE").path("webhookUrl").asString()).endsWith("/api/v1/webhooks/payments/stripe");
        assertThat(gateways.find("", "/provider", "STRIPE").path("testMode").asBoolean()).isTrue();
        assertThat(gateways.raw()).doesNotContain("sk_test_", "whsec_", "rzp-secret");
        assertThat(admin.post("/admin/payment-gateways/STRIPE/check").ok().text("/message")).contains("may take payments", "GBP");
        WORLD.answer("/stripe/v1/account", 401, "{\"error\":{\"message\":\"Invalid API Key provided: sk_test_for-tests\"}}");
        Api.Reply wrong = admin.post("/admin/payment-gateways/STRIPE/check").ok();
        assertThat(wrong.at("/working").asBoolean()).isFalse();
        assertThat(wrong.raw()).doesNotContain("sk_test_");
        patient.get("/admin/payment-gateways").refused(403, "ACCESS_DENIED");
    }

    @Test
    void stripeReportsAPaymentAndARefund() {
        Story story = journey.story("Stripe Person").chosen();
        String invoice = issuedInvoice(story);
        String pay = "/patient/invoices/" + invoice + "/pay";
        Api keyed = story.api().header("Idempotency-Key", "click-0001-" + invoice);
        Api.Reply order = keyed.post(pay, Map.of("currency", "GBP")).ok();
        assertThat(order.text("/provider")).isEqualTo("STRIPE");
        assertThat(order.text("/checkoutUrl")).startsWith("https://checkout.stripe.com/");
        assertThat(keyed.post(pay, Map.of("currency", "GBP")).ok().text("/paymentId")).as("the same request again").isEqualTo(order.text("/paymentId"));
        keyed.post(pay, Map.of("currency", "EUR")).refused(409, "IDEMPOTENCY_KEY_REUSED");
        story.api().header("Idempotency-Key", "x").post(pay, Map.of("currency", "GBP")).refused(400, "INVALID_IDEMPOTENCY_KEY");
        Call sent = WORLD.calls(SESSIONS).stream().filter(c -> c.text().contains(order.text("/reference"))).findFirst().orElseThrow();
        String form = URLDecoder.decode(sent.text(), StandardCharsets.UTF_8);
        assertThat(sent.header("Authorization")).isEqualTo("Bearer sk_test_for-tests");
        assertThat(sent.header("Idempotency-Key")).isEqualTo("order-" + order.text("/paymentId"));
        assertThat(form).contains("[unit_amount]=" + order.at("/amountMinor").asLong(), "[currency]=gbp", "mode=payment", "billing_address_collection=required", "[description]=", "adaptive_pricing[enabled]=false", "?payment=" + order.text("/paymentId"));
        assertThat(form).as("no name, address or treatment for the payment company").doesNotContain("Stripe Person", story.patient().email(), "knee");

        Map<String, Object> paid = session(order, "paid");
        deliver("checkout.session.completed", paid, "evt_wrong", "whsec_other", Instant.now()).refused(401, "INVALID_SIGNATURE");
        deliver("checkout.session.completed", paid, "evt_old", STRIPE_WEBHOOK_SECRET, Instant.now().minusSeconds(3600)).refused(401, "INVALID_SIGNATURE");
        for (String header : List.of("", "t=,v1=", "t=abc,v1=abc", "nonsense", "v1=0")) {
            journey.visitor().header("Stripe-Signature", header).send("POST", "/webhooks/payments/stripe", "{}".getBytes(StandardCharsets.UTF_8), "application/json").refused(401, "INVALID_SIGNATURE");
        }
        journey.visitor().send("POST", "/webhooks/payments/stripe", "{}".getBytes(StandardCharsets.UTF_8), "application/json").refused(401, "INVALID_SIGNATURE");
        Map<String, Object> cheaper = session(order, "paid");
        cheaper.put("amount_total", 1);
        assertThat(deliver("checkout.session.completed", cheaper)).isEqualTo("rejected");
        assertThat(deliver("checkout.session.completed", session(order, "unpaid"))).as("a bank debit is only announced").isEqualTo("authorized");
        assertThat(story.api().get("/invoices/" + invoice).text("/status")).isEqualTo("ISSUED");
        assertThat(deliver("checkout.session.async_payment_succeeded", paid, "evt_paid" + invoice, STRIPE_WEBHOOK_SECRET, Instant.now()).ok().text("/result")).isEqualTo("captured");
        assertThat(deliver("checkout.session.async_payment_succeeded", paid, "evt_paid" + invoice, STRIPE_WEBHOOK_SECRET, Instant.now()).ok().text("/result")).isEqualTo("duplicate");
        assertThat(deliver("checkout.session.completed", paid)).isEqualTo("already applied");
        assertThat(deliver("customer.created", Map.of("id", "cus_1"))).isEqualTo("ignored");
        assertThat(story.api().get("/invoices/" + invoice).text("/status")).isEqualTo("PAID");
        Api.Reply history = story.api().get("/patient/payments").ok();
        assertThat(history.find("/items", "/id", order.text("/paymentId")).path("status").asString()).isEqualTo("CAPTURED");
        assertThat(history.text("/items/0/caseId")).startsWith("MED-");

        String refund = story.coordinator().post("/agency/refunds", Map.of("paymentId", order.text("/paymentId"), "amountInr", 1000, "reason", "Goodwill")).expect(201).text("/id");
        assertThat(journey.staff("admin").post("/admin/refunds/" + refund + "/approve", Map.of("note", "ok")).ok().text("/status")).isEqualTo("PROCESSING");
        assertThat(story.api().get("/patient/payments").ok().find("/items", "/id", order.text("/paymentId")).path("refundPending").asBoolean()).isTrue();
        String asked = URLDecoder.decode(WORLD.calls("/stripe/v1/refunds").getLast().text(), StandardCharsets.UTF_8);
        assertThat(asked).contains("payment_intent=pi_" + order.text("/orderId"), "[reference]=" + refund);
        String gatewayId = text("SELECT provider_refund_id FROM refunds WHERE id = ?::uuid", refund);
        assertThat(deliver("refund.updated", json("id", gatewayId, "object", "refund", "status", "succeeded", "payment_intent", "pi_" + order.text("/orderId"), "amount", 100, "currency", "gbp"))).isEqualTo("refund completed");

        List<String> steps = story.coordinator().get("/agency/payments/" + order.text("/paymentId") + "/trail").ok().each("", "/action");
        assertThat(steps).containsSubsequence("PAYMENT_STARTED", "PAYMENT_AUTHORIZED", "PAYMENT_CAPTURED", "REFUND_REQUESTED", "REFUND_APPROVED", "REFUND_COMPLETED").contains("checkout.session.async_payment_succeeded", "refund.updated");
        story.otherCoordinator().get("/agency/payments/" + order.text("/paymentId") + "/trail").refused(404, "NOT_FOUND");
    }

    @Test
    void theBrowserDecidesNothingAndStripeIsAskedInstead() {
        Story story = journey.story("Back From Stripe").chosen();
        String invoice = issuedInvoice(story);
        Api.Reply order = story.api().post("/patient/invoices/" + invoice + "/pay", Map.of("currency", "USD")).ok();
        String payment = "/patient/payments/" + order.text("/paymentId");
        story.api().post(payment + "/confirm", Map.of("providerPaymentId", "pi_x", "signature", "x")).refused(400, "INVALID_SIGNATURE");
        String page = SESSIONS + "/" + order.text("/orderId");
        WORLD.answer(page, 200, "{\"id\":\"" + order.text("/orderId") + "\",\"object\":\"checkout.session\",\"status\":\"open\",\"payment_status\":\"unpaid\"}");
        assertThat(story.api().post(payment + "/refresh").ok().text("/status")).isEqualTo("CREATED");
        journey.patient("Someone Else").api().post(payment + "/refresh").refused(404, "NOT_FOUND");
        WORLD.answer(page, 200, JsonMapper.builder().build().writeValueAsString(session(order, "paid")));
        assertThat(story.api().post(payment + "/refresh").ok().text("/status")).isEqualTo("CAPTURED");
        assertThat(story.api().get("/invoices/" + invoice).text("/status")).isEqualTo("PAID");
    }

    @Test
    void razorpayStepsInWhenStripeDoesNotAnswer() {
        Story story = journey.story("Stripe Is Down").chosen();
        String pay = "/patient/invoices/" + issuedInvoice(story) + "/pay";
        WORLD.answer(SESSIONS, 500, "{\"error\":{\"message\":\"internal\"}}");
        assertThat(story.api().post(pay, Map.of("currency", "GBP", "provider", "STRIPE")).ok().text("/provider")).isEqualTo("RAZORPAY");
        WORLD.answer(SESSIONS, 400, "{\"error\":{\"type\":\"invalid_request_error\",\"message\":\"Your account cannot currently make live charges.\"}}");
        Api.Reply other = story.api().post(pay, Map.of("currency", "EUR", "provider", "STRIPE")).ok();
        assertThat(other.text("/provider")).isEqualTo("RAZORPAY");
        assertThat(other.at("/checkoutUrl").isNull()).isTrue();
        assertThat(count("SELECT count(*) FROM payments WHERE patient_id = ? AND provider = 'STRIPE'", story.patientId())).as("no payment without an order").isZero();
    }

    @Test
    void anAbandonedPageIsClosedWithoutAMessage() {
        Story story = journey.story("Changed My Mind").chosen();
        String pay = "/patient/invoices/" + issuedInvoice(story) + "/pay";
        Api.Reply first = story.api().post(pay, Map.of("currency", "GBP")).ok();
        Api.Reply second = story.api().post(pay, Map.of("currency", "INR")).ok();
        assertThat(second.text("/provider")).isEqualTo("RAZORPAY");
        assertThat(WORLD.calls(SESSIONS + "/" + first.text("/orderId") + "/expire")).as("the first page cannot take the money a second time").hasSize(1);
        assertThat(deliver("checkout.session.expired", session(first, "unpaid"))).isEqualTo("not completed");
        assertThat(text("SELECT status || ', ' || failure_reason FROM payments WHERE id = ?::uuid", first.text("/paymentId"))).isEqualTo("FAILED, Not completed");
        assertThat(count("SELECT count(*) FROM notifications n JOIN patient_profiles p ON p.user_id = n.user_id WHERE p.id = ? AND n.notification_type = 'PAYMENT_FAILED'", story.patientId())).isZero();
    }

    @Test
    void lostMessagesAreFoundByTheReconciliation() {
        Story story = journey.story("Lost Stripe Messages").chosen();
        String invoice = issuedInvoice(story);
        Api.Reply order = story.api().post("/patient/invoices/" + invoice + "/pay", Map.of("currency", "EUR")).ok();
        WORLD.answer(SESSIONS + "/" + order.text("/orderId"), 200, JsonMapper.builder().build().writeValueAsString(session(order, "paid")));
        clock.advance(Duration.ofMinutes(11));
        reconciliation.run();
        clock.reset();
        assertThat(story.api().get("/invoices/" + invoice).text("/status")).isEqualTo("PAID");
        String refund = story.coordinator().post("/agency/refunds", Map.of("paymentId", order.text("/paymentId"), "amountInr", 500, "reason", "Goodwill")).expect(201).text("/id");
        journey.staff("admin").post("/admin/refunds/" + refund + "/approve", Map.of("note", "ok")).ok();
        String gatewayId = text("SELECT provider_refund_id FROM refunds WHERE id = ?::uuid", refund);
        WORLD.answer("/stripe/v1/refunds/" + gatewayId, 200, "{\"id\":\"" + gatewayId + "\",\"object\":\"refund\",\"status\":\"succeeded\"}");
        clock.advance(Duration.ofMinutes(11));
        reconciliation.run();
        clock.reset();
        assertThat(text("SELECT status FROM refunds WHERE id = ?::uuid", refund)).isEqualTo("COMPLETED");
    }
}
