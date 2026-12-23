package com.carevoyage.journeys;

import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.support.Api;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.Story;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import static org.assertj.core.api.Assertions.assertThat;

/** Invoices, gateway payments, webhooks and refunds with the test gateway. */
class PaymentIT extends ApiTest {
    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Autowired
    CareVoyageProperties properties;

    private Api.Reply deliver(String event, Map<String, Object> payment, String eventId, String secret) {
        byte[] body = JSON.writeValueAsBytes(Map.of("event", event, "payload", Map.of("payment", Map.of("entity", payment))));
        return journey.visitor().header("X-Razorpay-Signature", Hashing.hmacSha256Hex(secret, body)).header("X-Razorpay-Event-Id", eventId).send("POST", "/webhooks/payments/sandbox", body, "application/json");
    }

    private String deliver(String event, Map<String, Object> payment, String eventId) {
        return deliver(event, payment, eventId, properties.payments().webhookSecret()).expect(200).text("/result");
    }

    /** The service fee the platform drafted when the patient accepted the quotation. */
    private Api.Reply fee(Story story) {
        return story.coordinator().get("/invoices/" + story.coordinator().get("/agency/invoices?patientId=" + story.patientId()).expect(200).text("/items/0/id")).expect(200);
    }

    private String issuedInvoice(Story story, String type, Object... more) {
        Map<String, Object> invoice = json("patientId", story.patientId(), "type", type, "dueDate", LocalDate.now().plusDays(20), "items", List.of(Map.of("description", "Test position", "quantity", 1, "unitAmountInr", 90720)));
        invoice.putAll(json(more));
        String id = story.coordinator().post("/agency/invoices", invoice).expect(201).text("/id");
        story.coordinator().post("/agency/invoices/" + id + "/issue").ok();
        return id;
    }

    @Test
    void theServiceFeeIsDraftedWhenAQuotationIsAccepted() {
        Story story = journey.story("Service Fee").chosen();
        Api.Reply draft = fee(story);
        assertThat(draft.text("/type")).isEqualTo("AGENCY_SERVICE");
        assertThat(draft.text("/status")).isEqualTo("DRAFT");
        assertThat(draft.text("/quotationReference")).isEqualTo(story.quotationReference());
        BigDecimal expected = new BigDecimal("252002.50").multiply(setting("agency_fee_percent")).movePointLeft(2).setScale(2, RoundingMode.HALF_UP).max(setting("agency_fee_min_inr")).min(setting("agency_fee_max_inr"));
        assertThat(draft.number("/subtotalInr")).isEqualByComparingTo(expected);
        assertThat(draft.number("/totalInr")).isEqualByComparingTo(expected.multiply(BigDecimal.ONE.add(setting("agency_tax_percent").movePointLeft(2))).setScale(2, RoundingMode.HALF_UP));

        String path = "/invoices/" + draft.text("/id");
        assertThat(story.api().get("/patient/invoices").at("/totalItems").asInt()).as("drafts are internal").isZero();
        story.api().get(path).expect(404);
        story.api().post("/patient" + path + "/pay", Map.of("currency", "GBP")).expect(404);
        assertThat(story.coordinator().post("/agency" + path + "/issue").ok().at("/payableOnline").asBoolean()).isTrue();
        Api.Reply seen = story.api().get(path).expect(200);
        assertThat(seen.text("/rate/currency")).isEqualTo("GBP");
        assertThat(seen.number("/total")).isPositive();
        journey.patient("Other Payer").api().get(path).expect(404);
        story.desk().get(path).expect(403);
        assertThat(story.api().get(path + "/pdf").expect(200).raw()).startsWith("%PDF");
    }

    private BigDecimal setting(String key) {
        return new BigDecimal(text("SELECT value FROM system_settings WHERE setting_key = ?", "pricing." + key));
    }

    @Test
    void hospitalChargesAreRecordedButNeverCollectedByTheAgency() {
        Story story = journey.story("Hospital Bill").chosen();
        Map<String, Object> withoutHospital = json("patientId", story.patientId(), "type", "HOSPITAL", "dueDate", LocalDate.now().plusDays(20), "items", List.of(Map.of("description", "Surgery", "quantity", 1, "unitAmountInr", 250000)));
        story.coordinator().post("/agency/invoices", withoutHospital).refused(400, "HOSPITAL_REQUIRED");
        String id = issuedInvoice(story, "HOSPITAL", "hospitalId", journey.hospital("palmgrove"));
        story.api().post("/patient/invoices/" + id + "/pay", Map.of("currency", "GBP")).refused(409, "PAID_TO_HOSPITAL");
        String record = "/agency/invoices/" + id + "/record-payment";
        story.coordinator().post(record, Map.of("amountInr", 50000, "method", "Bank transfer to the hospital", "receivedOn", LocalDate.now())).expect(201);
        Api.Reply after = story.coordinator().get("/invoices/" + id);
        assertThat(after.text("/status")).isEqualTo("PARTIALLY_PAID");
        assertThat(after.number("/outstandingInr")).isEqualByComparingTo("40720");
        story.coordinator().post(record, Map.of("amountInr", 40721, "method", "Bank transfer", "receivedOn", LocalDate.now())).refused(400, "TOO_MUCH");
        story.coordinator().post("/agency/invoices/" + id + "/void", Map.of("note", "wrong")).expect(409);
    }

    @Test
    void aPaymentCountsOnceHoweverOftenItIsReported() throws Exception {
        Story story = journey.story("One Payment").chosen();
        String invoice = fee(story).text("/id");
        story.coordinator().post("/agency/invoices/" + invoice + "/issue").ok();
        Api.Reply order = story.api().post("/patient/invoices/" + invoice + "/pay", Map.of("currency", "GBP")).expect(200);
        assertThat(order.number("/amount").movePointRight(2)).isEqualByComparingTo(order.number("/amountMinor"));
        assertThat(story.api().post("/patient/invoices/" + invoice + "/pay", Map.of("currency", "GBP")).text("/orderId")).as("a second click reuses the order").isEqualTo(order.text("/orderId"));
        story.api().post("/patient/invoices/" + invoice + "/pay", Map.of("currency", "JPY")).expect(400);

        String key = UUID.randomUUID().toString();
        Map<String, Object> payment = json("id", "pay_" + key, "order_id", order.text("/orderId"), "amount", order.at("/amountMinor").asLong(), "currency", "GBP", "method", "card");
        deliver("payment.captured", payment, key + "-1", "wrong-secret").refused(401, "INVALID_SIGNATURE");
        Map<String, Object> cheaper = new LinkedHashMap<>(payment);
        cheaper.put("amount", 100);
        assertThat(deliver("payment.captured", cheaper, key + "-2")).isEqualTo("rejected");
        Map<String, Object> unknown = new LinkedHashMap<>(payment);
        unknown.put("order_id", "order_unknown");
        assertThat(deliver("payment.captured", unknown, key + "-3")).isEqualTo("rejected");
        assertThat(story.api().get("/invoices/" + invoice).text("/status")).isEqualTo("ISSUED");
        assertThat(deliver("payment.authorized", payment, key + "-4")).isEqualTo("authorized");

        try (ExecutorService pool = Executors.newFixedThreadPool(6)) {
            List<Callable<String>> deliveries = Collections.nCopies(6, () -> deliver("payment.captured", payment, key + "-5"));
            List<String> results = new ArrayList<>();
            for (var result : pool.invokeAll(deliveries)) {
                results.add(result.get());
            }
            assertThat(results).as("six deliveries at the same moment").containsOnlyOnce("captured").filteredOn("duplicate"::equals).hasSize(5);
        }
        assertThat(deliver("payment.captured", payment, key + "-6")).as("a new event for the same payment").isEqualTo("already applied");
        assertThat(deliver("payment.failed", payment, key + "-7")).as("a late failure").isEqualTo("already applied");

        Api.Reply paid = story.api().get("/invoices/" + invoice);
        assertThat(paid.text("/status")).isEqualTo("PAID");
        assertThat(paid.number("/paidInr")).isEqualByComparingTo(paid.number("/totalInr"));
        assertThat(count("SELECT count(*) FROM payments WHERE invoice_id = ?::uuid AND status = 'CAPTURED'", invoice)).isOne();
        assertThat(journey.staff("admin").get("/admin/webhook-events?size=50").expect(200).each("/items", "/status")).contains("PROCESSED", "FAILED");
        assertThat(count("SELECT count(*) FROM notifications n JOIN users u ON u.id = n.user_id WHERE u.email = ? AND n.notification_type = 'PAYMENT_RECEIVED' AND n.channel = 'EMAIL'", story.patient().email())).as("one receipt").isOne();
    }

    @Test
    void theBrowserAloneCannotMarkAnInvoiceAsPaid() {
        Story story = journey.story("Forged Checkout").chosen();
        String invoice = issuedInvoice(story, "TRAVEL");
        Api.Reply order = story.api().post("/patient/invoices/" + invoice + "/pay", Map.of("currency", "GBP")).expect(200);
        String confirm = "/patient/payments/" + order.text("/paymentId") + "/confirm";
        story.api().post(confirm, Map.of("providerPaymentId", "pay_x", "signature", "0".repeat(64))).refused(400, "INVALID_SIGNATURE");
        String signature = Hashing.hmacSha256Hex(properties.payments().webhookSecret(), (order.text("/orderId") + "|pay_x").getBytes(StandardCharsets.UTF_8));
        assertThat(story.api().post(confirm, Map.of("providerPaymentId", "pay_x", "signature", signature)).ok().text("/status")).as("only the gateway reports a capture").isEqualTo("CREATED");
        assertThat(story.api().get("/invoices/" + invoice).text("/status")).isEqualTo("ISSUED");
    }

    @Test
    void aDeclinedPaymentCanBeRepeated() {
        Story story = journey.story("Declined Card").chosen();
        String invoice = issuedInvoice(story, "TRAVEL", "taxPercent", 5);
        assertThat(story.api().get("/invoices/" + invoice).number("/totalInr")).isEqualByComparingTo("95256");
        String first = story.api().post("/patient/invoices/" + invoice + "/pay", Map.of("currency", "INR")).ok().text("/paymentId");
        Api.Reply declined = story.api().post("/patient/payments/" + first + "/sandbox", Map.of("success", false)).ok();
        assertThat(declined.text("/status")).isEqualTo("FAILED");
        assertThat(declined.text("/failureReason")).isNotBlank();
        String second = story.api().post("/patient/invoices/" + invoice + "/pay", Map.of("currency", "INR")).ok().text("/paymentId");
        assertThat(second).isNotEqualTo(first);
        journey.patient("Other Payer").api().post("/patient/payments/" + second + "/sandbox", Map.of("success", true)).expect(404);
        assertThat(story.api().post("/patient/payments/" + second + "/sandbox", Map.of("success", true)).ok().text("/status")).isEqualTo("CAPTURED");
        story.api().post("/patient/invoices/" + invoice + "/pay", Map.of("currency", "INR")).expect(409);
    }

    @Test
    void refundsNeedAnAdministratorWhoDidNotAskForThem() {
        Story story = journey.story("Fewer Nights").chosen();
        String invoice = issuedInvoice(story, "TRAVEL");
        String payment = story.api().post("/patient/invoices/" + invoice + "/pay", Map.of("currency", "INR")).ok().text("/paymentId");
        story.api().post("/patient/payments/" + payment + "/sandbox", Map.of("success", true)).ok();

        story.coordinator().post("/agency/refunds", Map.of("paymentId", payment, "amountInr", 90721, "reason", "Too much")).refused(400, "TOO_MUCH");
        String refund = story.coordinator().post("/agency/refunds", Map.of("paymentId", payment, "amountInr", 20000, "reason", "Five nights less")).expect(201).text("/id");
        story.coordinator().post("/agency/refunds", Map.of("paymentId", payment, "amountInr", 70721, "reason", "Open refunds count")).refused(400, "TOO_MUCH");
        story.coordinator().post("/admin/refunds/" + refund + "/approve", Map.of("note", "ok")).expect(403);
        Api admin = journey.staff("admin");
        assertThat(admin.post("/admin/refunds/" + refund + "/approve", Map.of("note", "Checked with the hotel")).ok().text("/status")).isEqualTo("COMPLETED");
        admin.post("/admin/refunds/" + refund + "/approve", Map.of("note", "again")).expect(409);
        Api.Reply payments = story.api().get("/patient/payments").expect(200);
        assertThat(payments.find("/items", "/id", payment).path("status").asString()).isEqualTo("PARTIALLY_REFUNDED");
        assertThat(payments.find("/items", "/id", payment).path("refundedInr").decimalValue()).isEqualByComparingTo("20000");

        Api second = journey.staff("second.admin");
        String own = admin.post("/agency/refunds", Map.of("paymentId", payment, "amountInr", 1000, "reason", "Goodwill")).expect(201).text("/id");
        admin.post("/admin/refunds/" + own + "/approve", Map.of("note", "My own request")).refused(409, "SECOND_PERSON_REQUIRED");
        second.post("/admin/refunds/" + own + "/reject", json("note", "Not agreed")).ok();
        assertThat(story.api().get("/patient/payments").find("/items", "/id", payment).path("refundedInr").decimalValue()).isEqualByComparingTo("20000");
        Api.Reply news = story.api().get("/notifications?size=100").expect(200);
        assertThat(news.each("/page/items", "/type")).contains("INVOICE_ISSUED", "PAYMENT_RECEIVED", "REFUND_UPDATE");
        assertThat(news.find("/page/items", "/type", "REFUND_UPDATE").path("body").asString()).contains("20,000");
    }
}
