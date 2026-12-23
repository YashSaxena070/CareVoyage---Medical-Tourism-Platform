package com.carevoyage.journeys;

import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.payment.service.PaymentReconciliationJob;
import com.carevoyage.support.Api;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.Journey;
import com.carevoyage.support.OutsideWorld.Answer;
import com.carevoyage.support.OutsideWorld.Call;
import com.carevoyage.support.OutsideWorld;
import com.carevoyage.support.Person;
import com.carevoyage.support.Story;
import com.carevoyage.support.TestFiles;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Function;

import static org.assertj.core.api.Assertions.assertThat;

/** The adapters to other companies: payments, WhatsApp, exchange rates, AI service and virus scanner. */
class OutsideServicesIT extends ApiTest {
    private static final OutsideWorld WORLD = OutsideWorld.start();
    private static final String WEBHOOK_SECRET = "gateway-webhook-secret-for-tests";
    private static final AtomicInteger NUMBER = new AtomicInteger();

    @Autowired
    PaymentReconciliationJob reconciliation;

    @DynamicPropertySource
    static void outside(DynamicPropertyRegistry registry) {
        Map.of("payments.provider", "razorpay", "payments.razorpay-key-id", "rzp_test_key", "payments.razorpay-key-secret", "rzp-secret-for-tests", "payments.razorpay-base-url", WORLD.url(),
                "payments.webhook-secret", WEBHOOK_SECRET, "exchange-rates.url", WORLD.url() + "/rates", "ai.enabled", "true", "ai.base-url", WORLD.url() + "/ai", "ai.internal-token", "internal-token-for-tests")
                .forEach((key, value) -> registry.add("carevoyage." + key, () -> value));
        Map.of("whatsapp.enabled", "true", "whatsapp.base-url", WORLD.url() + "/whatsapp", "whatsapp.phone-number-id", "100", "whatsapp.access-token", "wa-token", "whatsapp.app-secret", "wa-secret", "whatsapp.verify-token", "wa-verify",
                "malware.provider", "clamav", "malware.port", String.valueOf(WORLD.scannerPort())).forEach((key, value) -> registry.add("carevoyage." + key, () -> value));
        WORLD.answer("/v1/orders", call -> new Answer(200, "{\"id\":\"order_T" + NUMBER.incrementAndGet() + "\"}"));
        WORLD.answer("/v1/payments/", call -> new Answer(200, "{\"id\":\"rfnd_T" + NUMBER.incrementAndGet() + "\",\"status\":\"pending\"}"));
        WORLD.answer("/whatsapp/", call -> new Answer(200, "{\"messages\":[{\"id\":\"wamid.T" + NUMBER.incrementAndGet() + "\"}]}"));
    }

    private String issuedInvoice(Story story) {
        String id = story.coordinator().get("/agency/invoices?patientId=" + story.patientId()).expect(200).text("/items/0/id");
        story.coordinator().post("/agency/invoices/" + id + "/issue").ok();
        return id;
    }

    private Api.Reply webhook(String kind, String event, Map<String, Object> entity) {
        byte[] body = JsonMapper.builder().build().writeValueAsBytes(Map.of("event", event, "payload", Map.of(kind, Map.of("entity", entity))));
        return journey.visitor().header("X-Razorpay-Signature", Hashing.hmacSha256Hex(WEBHOOK_SECRET, body)).header("X-Razorpay-Event-Id", "evt_" + NUMBER.incrementAndGet()).send("POST", "/webhooks/payments/razorpay", body, "application/json");
    }

    @Test
    void theGatewayCreatesOrdersAndRefunds() {
        Story story = journey.story("Gateway Person").chosen();
        String invoice = issuedInvoice(story);
        Api.Reply order = story.api().post("/patient/invoices/" + invoice + "/pay", Map.of("currency", "GBP")).expect(200);
        Call sent = WORLD.calls("/v1/orders").getLast();
        assertThat(sent.header("Authorization")).isEqualTo("Basic " + Base64.getEncoder().encodeToString("rzp_test_key:rzp-secret-for-tests".getBytes(StandardCharsets.UTF_8)));
        assertThat(sent.json().path("amount").asLong()).isEqualTo(order.at("/amountMinor").asLong());
        assertThat(sent.json().path("currency").asString()).isEqualTo("GBP");
        assertThat(sent.json().path("receipt").asString()).isEqualTo(order.text("/reference"));
        assertThat(sent.text()).as("no name, address or treatment for the payment company").doesNotContain("Gateway Person", story.patient().email(), "knee");
        assertThat(order.raw()).as("the secret stays on the server").doesNotContain("rzp-secret-for-tests");
        story.api().post("/patient/payments/" + order.text("/paymentId") + "/sandbox", Map.of("success", true)).expect(404);

        String payment = "pay_T" + NUMBER.incrementAndGet();
        assertThat(webhook("payment", "payment.captured", json("id", payment, "order_id", order.text("/orderId"), "amount", order.at("/amountMinor").asLong(), "currency", "GBP", "method", "upi")).expect(200).text("/result")).isEqualTo("captured");
        assertThat(story.api().get("/invoices/" + invoice).text("/status")).isEqualTo("PAID");

        String refund = story.coordinator().post("/agency/refunds", Map.of("paymentId", order.text("/paymentId"), "amountInr", 1000, "reason", "Goodwill")).expect(201).text("/id");
        assertThat(journey.staff("admin").post("/admin/refunds/" + refund + "/approve", Map.of("note", "ok")).ok().text("/status")).as("the bank still works on it").isNotEqualTo("COMPLETED");
        Call asked = WORLD.calls("/v1/payments/" + payment + "/refund").getLast();
        String gatewayId = text("SELECT provider_refund_id FROM refunds WHERE id = ?::uuid", refund);
        webhook("refund", "refund.processed", json("id", gatewayId, "payment_id", payment, "amount", asked.json().path("amount").asLong(), "currency", "GBP")).expect(200);
        assertThat(text("SELECT status FROM refunds WHERE id = ?::uuid", refund)).isEqualTo("COMPLETED");
    }

    @Test
    void aLostWebhookIsFoundByTheReconciliation() {
        Story story = journey.story("Lost Webhook").chosen();
        String invoice = issuedInvoice(story);
        Api.Reply order = story.api().post("/patient/invoices/" + invoice + "/pay", Map.of("currency", "GBP")).expect(200);
        WORLD.answer("/v1/orders/" + order.text("/orderId") + "/payments", 200, "{\"items\":[{\"id\":\"pay_T" + NUMBER.incrementAndGet() + "\",\"order_id\":\"" + order.text("/orderId") + "\",\"amount\":" + order.at("/amountMinor").asLong()
                + ",\"currency\":\"GBP\",\"status\":\"captured\",\"method\":\"card\"}]}");
        reconciliation.run();
        assertThat(story.api().get("/invoices/" + invoice).text("/status")).as("still inside the waiting time").isEqualTo("ISSUED");
        clock.advance(Duration.ofMinutes(11));
        reconciliation.run();
        reconciliation.run();
        clock.reset();
        Api.Reply paid = story.api().get("/invoices/" + invoice);
        assertThat(paid.text("/status")).isEqualTo("PAID");
        assertThat(paid.number("/paidInr")).isEqualByComparingTo(paid.number("/totalInr"));
    }

    @Test
    void anUnreachableGatewayTakesNoMoney() {
        Story story = journey.story("Gateway Down").chosen();
        String invoice = issuedInvoice(story);
        Function<Call, Answer> healthy = call -> new Answer(200, "{\"id\":\"order_T" + NUMBER.incrementAndGet() + "\"}");
        WORLD.answer("/v1/orders", 500, "{\"error\":\"internal stack trace of the provider\"}");
        Api.Reply reply = story.api().post("/patient/invoices/" + invoice + "/pay", Map.of("currency", "GBP")).refused(502, "GATEWAY_UNAVAILABLE");
        assertThat(reply.raw()).doesNotContain("stack trace");
        WORLD.answer("/v1/orders", healthy);
        story.api().post("/patient/invoices/" + invoice + "/pay", Map.of("currency", "GBP")).expect(200);
    }

    private Person withWhatsApp(String phone) {
        Map<String, Object> form = journey.registration(Journey.address());
        form.put("whatsappOptIn", true);
        form.put("phone", phone);
        return journey.patient(form);
    }

    @Test
    void whatsAppIsUsedOnlyWithConsentAndCarriesNoMedicalDetails() {
        Story silent = journey.story("No WhatsApp").verified();
        journey.mails(silent.patient().email());
        int before = WORLD.calls("/whatsapp/").size();
        Story story = journey.story(withWhatsApp("+44 7700 900555")).verified();
        journey.mails(story.patient().email());

        List<Call> sent = WORLD.calls("/whatsapp/").subList(before, WORLD.calls("/whatsapp/").size());
        assertThat(sent).as("the coordinator and the finished verification").hasSize(2).allSatisfy(call -> {
            assertThat(call.path()).isEqualTo("/whatsapp/100/messages");
            assertThat(call.header("Authorization")).isEqualTo("Bearer wa-token");
            assertThat(call.json().path("to").asString()).isEqualTo("447700900555");
            assertThat(call.text()).doesNotContainPattern("\\b\\d{6}\\b").doesNotContain("passport", "knee", Story.HISTORY);
        });

        String message = text("SELECT provider_message_id FROM notifications WHERE channel = 'WHATSAPP' AND recipient LIKE '%900555' ORDER BY created_at DESC LIMIT 1");
        byte[] update = ("{\"entry\":[{\"changes\":[{\"value\":{\"statuses\":[{\"id\":\"" + message + "\",\"status\":\"delivered\"}]}}]}]}").getBytes(StandardCharsets.UTF_8);
        journey.visitor().header("X-Hub-Signature-256", "sha256=" + Hashing.hmacSha256Hex("wrong", update)).send("POST", "/webhooks/whatsapp", update, "application/json").expect(403);
        assertThat(text("SELECT status FROM notifications WHERE provider_message_id = ?", message)).isEqualTo("SENT");
        journey.visitor().header("X-Hub-Signature-256", "sha256=" + Hashing.hmacSha256Hex("wa-secret", update)).send("POST", "/webhooks/whatsapp", update, "application/json").expect(200);
        assertThat(text("SELECT status FROM notifications WHERE provider_message_id = ?", message)).isEqualTo("DELIVERED");
        assertThat(journey.visitor().get("/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wa-verify&hub.challenge=12345").expect(200).raw()).isEqualTo("12345");
        journey.visitor().get("/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=guess&hub.challenge=12345").expect(403);
    }

    @Test
    void aFailedMessageIsTriedAgainAndThenMarked() {
        WORLD.answer("/whatsapp/", 500, "{}");
        try {
            Story story = journey.story(withWhatsApp("+44 7700 900777")).submitted();
            for (int i = 0; i < 6; i++) {
                journey.mails(story.patient().email());
                jdbc.sql("UPDATE notifications SET next_attempt_at = now() WHERE status = 'QUEUED' AND recipient LIKE '%900777'").update();
            }
            assertThat(count("SELECT count(*) FROM notifications WHERE recipient LIKE '%900777' AND status = 'FAILED' AND attempts = 5 AND error IS NOT NULL")).isPositive();
            assertThat(count("SELECT count(*) FROM notifications WHERE recipient LIKE '%900777' AND status <> 'FAILED'")).isZero();
        } finally {
            WORLD.answer("/whatsapp/", call -> new Answer(200, "{\"messages\":[{\"id\":\"wamid.T" + NUMBER.incrementAndGet() + "\"}]}"));
        }
    }

    private static String rates(double aed) {
        return "{\"result\":\"success\",\"base_code\":\"INR\",\"rates\":{\"INR\":1,\"USD\":0.0112,\"GBP\":0.0084,\"EUR\":0.0096,\"CAD\":0.0155,\"AUD\":0.0170,\"SAR\":0.0420,\"AED\":" + aed + "}}";
    }

    private BigDecimal rate(String currency) {
        return journey.visitor().get("/public/currencies").expect(200).find("", "/currency", currency).path("rate").decimalValue();
    }

    @Test
    void exchangeRatesCarryTheirSourceAndSuddenJumpsAreIgnored() {
        Api admin = journey.staff("admin");
        WORLD.answer("/rates", 200, rates(0.0411));
        admin.post("/admin/exchange-rates/refresh").ok();
        assertThat(rate("GBP")).isEqualByComparingTo("0.0084");
        assertThat(rate("AED")).isEqualByComparingTo("0.0411");
        JsonNode shown = journey.visitor().get("/public/currencies").find("", "/currency", "GBP");
        assertThat(shown.path("provider").asString()).isEqualTo("ExchangeRate-API");
        assertThat(shown.path("live").asBoolean()).isTrue();

        WORLD.answer("/rates", 200, rates(0.0822).replace("0.0084", "0.0085"));
        admin.post("/admin/exchange-rates/refresh").ok();
        assertThat(rate("GBP")).isEqualByComparingTo("0.0085");
        assertThat(rate("AED")).as("twice as much is far more likely an error").isEqualByComparingTo("0.0411");

        WORLD.answer("/rates", 200, rates(0.0411).replace("\"base_code\":\"INR\"", "\"base_code\":\"USD\""));
        admin.post("/admin/exchange-rates/refresh").refused(502, "RATE_PROVIDER_INVALID");
        WORLD.answer("/rates", 503, "{}");
        admin.post("/admin/exchange-rates/refresh").refused(502, "RATE_PROVIDER_UNAVAILABLE");
        assertThat(rate("GBP")).as("the last known rate stays").isEqualByComparingTo("0.0085");
    }

    @Test
    void theAiServiceReadsAFileOnlyWithConsentAndWithoutItsName() {
        WORLD.answer("/ai/v1/documents/extract", 200, "{\"detectedType\":\"LAB_REPORT\",\"confidence\":0.92,\"fields\":[{\"code\":\"REPORT_DATE\",\"label\":\"Date\",\"value\":\"2026-11-02\"}],\"summary\":[\"Blood count\"],\"warnings\":[],\"pages\":1,\"engine\":\"rules\"}");
        Story story = journey.story("Consent For Reading").submitted();
        String extract = "/ai/documents/" + story.reportId() + "/extract";
        story.coordinator().post(extract).refused(409, "AI_CONSENT_MISSING");
        story.coordinator().post("/ai/documents/" + story.passportId() + "/extract").refused(409, "IDENTITY_NOT_PROCESSED");
        assertThat(WORLD.calls("/ai/v1/documents/extract")).as("nothing left the platform").isEmpty();

        story.api().post("/patient/consents", Map.of("type", "AI_PROCESSING")).ok();
        Api.Reply result = story.coordinator().post(extract).expect(200);
        assertThat(result.text("/status")).isEqualTo("COMPLETED");
        assertThat(result.text("/disclaimer")).isNotBlank();
        Call sent = WORLD.calls("/ai/v1/documents/extract").getLast();
        assertThat(sent.header("X-Internal-Token")).isEqualTo("internal-token-for-tests");
        assertThat(sent.text()).contains("%PDF").doesNotContain("knee report.pdf", "Consent For Reading");
        story.api().post(extract).expect(403);
        story.otherCoordinator().post(extract).expect(403, 404);
    }

    @Test
    void aMessageDraftUsesTheLanguageModelOnlyWithConsent() {
        WORLD.answer("/ai/v1/message-draft", 200, "{\"text\":\"Dear {{patient}}, one document is missing. {{coordinator}}\",\"engine\":\"rules\"}");
        Story story = journey.story("Drafted Person").submitted();
        Map<String, Object> draft = json("patientId", story.patientId(), "purpose", "DOCUMENTS_MISSING", "note", null, "language", "en");
        assertThat(story.coordinator().post("/ai/message-draft", draft).expect(200).text("/body")).startsWith("Dear Drafted, one").doesNotContain("{{");
        Call first = WORLD.calls("/ai/v1/message-draft").getLast();
        assertThat(first.json().path("allowModel").asBoolean()).isFalse();
        assertThat(first.text()).as("the name is filled in afterwards").doesNotContain("Drafted Person", story.patient().email());
        story.api().post("/patient/consents", Map.of("type", "AI_PROCESSING")).ok();
        story.coordinator().post("/ai/message-draft", draft).expect(200);
        assertThat(WORLD.calls("/ai/v1/message-draft").getLast().json().path("allowModel").asBoolean()).isTrue();
    }

    @Test
    void theAssistantKnowsOnlyPublicTexts() {
        journey.story("Hidden From Assistant").submitted();
        WORLD.answer("/ai/v1/assistant", 200, "{\"answer\":\"Two to three weeks are common.\",\"links\":[],\"engine\":\"rules\"}");
        Api.Reply answer = journey.visitor().post("/ai/assistant", Map.of("messages", List.of(Map.of("role", "USER", "text", "How long do I stay in India for a new knee?")), "language", "en")).expect(200);
        assertThat(answer.text("/disclaimer")).isNotBlank();
        assertThat(WORLD.calls("/ai/v1/assistant").getLast().text()).contains("How long do I stay").doesNotContain("Hidden From Assistant", Story.HISTORY);
        WORLD.answer("/ai/v1/assistant", 500, "{}");
        journey.visitor().post("/ai/assistant", Map.of("messages", List.of(Map.of("role", "USER", "text", "Hello?")), "language", "en")).refused(503, "AI_UNAVAILABLE");
    }

    @Test
    void everyUploadIsScannedAndRefusedWhenTheScannerIsDown() {
        Person person = journey.patient("Scanned Person");
        String path = "/patient/documents?type=MEDICAL_REPORT";
        Api desk = journey.staff("desk.samavani");
        person.api().upload(path, "report.pdf", TestFiles.virus()).refused(400, "MALWARE_FOUND");
        person.api().upload(path, "report.pdf", TestFiles.pdf()).expect(201);
        WORLD.scannerWorks(false);
        try {
            person.api().upload(path, "report.pdf", TestFiles.pdf()).refused(503, "SCAN_UNAVAILABLE");
            desk.upload("/hospital/images", "garden.png", TestFiles.png(), Map.of("caption", "Garden")).refused(503, "SCAN_UNAVAILABLE");
        } finally {
            WORLD.scannerWorks(true);
        }
        assertThat(count("SELECT count(*) FROM medical_documents WHERE patient_id = ?", person.patientId())).isOne();
    }
}
