package com.carevoyage.journeys;

import com.carevoyage.payment.service.PaymentReconciliationJob;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.OutsideWorld;
import com.carevoyage.support.OutsideWorld.Answer;
import com.carevoyage.support.Story;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

/** The platform connected to stand-ins of other companies. They answer on this computer. */
abstract class OutsideTest extends ApiTest {
    protected static final OutsideWorld WORLD = OutsideWorld.start();
    protected static final String WEBHOOK_SECRET = "gateway-webhook-secret-for-tests";
    protected static final String STRIPE_WEBHOOK_SECRET = "whsec_for-tests";
    protected static final AtomicInteger NUMBER = new AtomicInteger();

    @DynamicPropertySource
    static void outside(DynamicPropertyRegistry registry) {
        registry.add("carevoyage.maps.hotel-search-url", () -> WORLD.url() + "/overpass");
        Map.of("payments.provider", "razorpay", "payments.razorpay-key-id", "rzp_test_key", "payments.razorpay-key-secret", "rzp-secret-for-tests", "payments.razorpay-base-url", WORLD.url(),
                "payments.webhook-secret", WEBHOOK_SECRET, "exchange-rates.url", WORLD.url() + "/rates", "ai.enabled", "true", "ai.base-url", WORLD.url() + "/ai", "ai.internal-token", "internal-token-for-tests")
                .forEach((key, value) -> registry.add("carevoyage." + key, () -> value));
        Map.of("whatsapp.enabled", "true", "whatsapp.base-url", WORLD.url() + "/whatsapp", "whatsapp.phone-number-id", "100", "whatsapp.access-token", "wa-token", "whatsapp.app-secret", "wa-secret", "whatsapp.verify-token", "wa-verify",
                "malware.provider", "clamav", "malware.port", String.valueOf(WORLD.scannerPort())).forEach((key, value) -> registry.add("carevoyage." + key, () -> value));
        Map.of("stripe-secret-key", "sk_test_for-tests", "stripe-webhook-secret", STRIPE_WEBHOOK_SECRET, "stripe-base-url", WORLD.url() + "/stripe").forEach((key, value) -> registry.add("carevoyage.payments." + key, () -> value));
        WORLD.answer("/v1/orders", call -> new Answer(200, "{\"id\":\"order_T" + NUMBER.incrementAndGet() + "\"}"));
        WORLD.answer("/v1/payments/", call -> new Answer(200, "{\"id\":\"rfnd_T" + NUMBER.incrementAndGet() + "\",\"status\":\"pending\"}"));
        WORLD.answer("/whatsapp/", call -> new Answer(200, "{\"messages\":[{\"id\":\"wamid.T" + NUMBER.incrementAndGet() + "\"}]}"));
    }

    @Autowired
    PaymentReconciliationJob reconciliation;

    protected String issuedInvoice(Story story) {
        String id = story.coordinator().get("/agency/invoices?patientId=" + story.patientId()).expect(200).text("/items/0/id");
        story.coordinator().post("/agency/invoices/" + id + "/issue").ok();
        return id;
    }
}
