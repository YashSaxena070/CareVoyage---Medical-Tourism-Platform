package com.carevoyage.auth;

import com.carevoyage.auth.service.Totp;
import com.carevoyage.common.cache.EphemeralStore;
import com.carevoyage.common.cache.RedisEphemeralStore;
import com.carevoyage.support.Api;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.Journey;
import com.carevoyage.support.Person;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalManagementPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import redis.embedded.RedisServer;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.ServerSocket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

/** The switches that production turns on: mandatory second step for staff, rate limits, secure cookies, no API documentation. */
@TestPropertySource(properties = {"carevoyage.security.mfa-enforced=true", "carevoyage.security.rate-limit-enabled=true", "carevoyage.security.cookie-secure=true",
        "management.prometheus.metrics.export.enabled=true", "carevoyage.security.api-docs-enabled=false", "springdoc.api-docs.enabled=false", "springdoc.swagger-ui.enabled=false"})
class HardenedModeIT extends ApiTest {
    private static final RedisServer REDIS = redis();

    @Autowired
    EphemeralStore store;
    @LocalManagementPort
    int managementPort;

    private static RedisServer redis() {
        try (ServerSocket free = new ServerSocket(0)) {
            int port = free.getLocalPort();
            free.close();
            RedisServer server = RedisServer.newRedisServer().port(port).bind("127.0.0.1").setting("save \"\"").setting("maxmemory 32mb").build();
            server.start();
            Runtime.getRuntime().addShutdownHook(new Thread(() -> stop(server)));
            return server;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static void stop(RedisServer server) {
        try {
            server.stop();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @DynamicPropertySource
    static void sharedStore(DynamicPropertyRegistry registry) {
        registry.add("carevoyage.redis.enabled", () -> "true");
        registry.add("spring.data.redis.url", () -> "redis://127.0.0.1:" + REDIS.ports().getFirst());
    }

    @Test
    void countersAndValuesAreSharedThroughRedis() throws Exception {
        assertThat(store).isInstanceOf(RedisEphemeralStore.class);
        store.put("test:value", "1", Duration.ofMillis(300));
        assertThat(store.get("test:value")).contains("1");
        assertThat(store.increment("test:count", Duration.ofMillis(500))).isEqualTo(1);
        Thread.sleep(320);
        assertThat(store.get("test:value")).isEmpty();
        assertThat(store.increment("test:count", Duration.ofMillis(500))).isEqualTo(2);
        Thread.sleep(320);
        assertThat(store.increment("test:count", Duration.ofMillis(500))).as("the time starts with the first increment").isEqualTo(1);
        store.remove("test:count");
        assertThat(store.get("test:count")).isEmpty();
    }

    /** Whether a session was ended is written there, so nobody gets in while it cannot be read. */
    @Test
    void whileRedisIsAwayOnlyThePublicWebsiteWorks() throws Exception {
        Person person = journey.patient("Outage Person");
        person.api().get("/patient/dashboard").expect(200);
        stop(REDIS);
        try {
            journey.visitor().get("/public/treatments").expect(200);
            journey.visitor().get("/public/hospitals").expect(200);
            person.api().get("/patient/dashboard").expect(500);
        } finally {
            REDIS.start();
            await().atMost(Duration.ofSeconds(40)).ignoreExceptions().until(() -> store.increment("test:back", Duration.ofSeconds(5)) > 0);
        }
        person.api().get("/patient/dashboard").expect(200);
    }

    private Api from(String address) {
        return journey.visitor().header("X-Forwarded-For", address);
    }

    @Test
    void staffMustSetUpASecondStep() {
        journey.createStaff("admin");
        Api admin = from("198.51.100.1");
        Api.Reply login = admin.post("/auth/login", Map.of("email", "admin" + Journey.DOMAIN, "password", Journey.PASSWORD)).expect(200);
        assertThat(login.text("/status")).isEqualTo("MFA_SETUP_REQUIRED");
        assertThat(login.text("/accessToken")).isNull();
        String setup = login.text("/challengeToken");
        journey.visitor().token(setup).get("/admin/users").expect(401);

        String secret = admin.post("/auth/mfa/setup", Map.of("setupToken", setup)).expect(200).text("/secret");
        String code = Totp.code(secret, clock.instant().getEpochSecond() / Totp.STEP_SECONDS);
        Api.Reply session = admin.post("/auth/mfa/enable", Map.of("setupToken", setup, "code", code)).expect(200);
        assertThat(session.each("/recoveryCodes", "")).hasSize(8);
        assertThat(session.headers().allValues("Set-Cookie")).hasSize(3).allSatisfy(cookie -> assertThat(cookie).contains("; Secure"));
        admin.token(session.text("/session/accessToken")).get("/admin/users").expect(200);
        assertThat(admin.get("/auth/me").expect(200).at("/mfaMandatory").asBoolean()).isTrue();
        assertThat(journey.patient("Free Choice").api().get("/auth/me").expect(200).at("/mfaMandatory").asBoolean()).isFalse();
        admin.post("/auth/mfa/disable", Map.of("password", Journey.PASSWORD, "code", session.text("/recoveryCodes/0"))).refused(403, "ACCESS_DENIED");
    }

    @Test
    void passwordGuessingIsSlowedDownPerAddress() {
        Map<String, String> guess = Map.of("email", "somebody@example.com", "password", "Wrong-Pass-1");
        for (int i = 0; i < 10; i++) {
            from("198.51.100.20").post("/auth/login", guess).expect(401);
        }
        Api.Reply limited = from("198.51.100.20").post("/auth/login", guess).refused(429, "RATE_LIMITED");
        assertThat(limited.header("Retry-After")).isEqualTo("60");
        from("198.51.100.21").post("/auth/login", guess).expect(401);
        // Another spelling of the same address
        from("198.51.100.20").post("/auth/%6Cogin", guess).refused(429, "RATE_LIMITED");
        // A made-up first address in the header does not help: the proxy adds the real one behind it
        from("192.0.2.77, 198.51.100.20").post("/auth/login", guess).refused(429, "RATE_LIMITED");
    }

    /** All visitors together read many more pages than one visitor may. */
    @Test
    void theWebsiteServerIsNotLimitedWhenItReadsPublicPages() {
        for (int i = 0; i < 605; i++) {
            journey.visitor().get("/public/currencies").expect(200);
        }
        for (int i = 0; i < 600; i++) {
            from("198.51.100.40").get("/public/currencies").expect(200);
        }
        from("198.51.100.40").get("/public/currencies").refused(429, "RATE_LIMITED");
        from("198.51.100.41").get("/public/currencies").expect(200);
    }

    @Test
    void websiteFormsAreLimitedToo() {
        Map<String, Object> lead = json("type", "CONTACT", "fullName", "Busy Person", "email", "busy@example.com", "message", "A question about knee surgery.", "preferredLanguage", "en", "privacyAccepted", true);
        for (int i = 0; i < 5; i++) {
            from("198.51.100.30").post("/public/leads", lead).ok();
        }
        from("198.51.100.30").post("/public/leads", lead).refused(429, "RATE_LIMITED");
    }

    @Test
    void figuresForMonitoringAreOnlyOnTheInternalPort() throws Exception {
        journey.visitor().get("/public/treatments").expect(200);
        journey.visitor().page("/actuator/prometheus").expect(401, 404);
        journey.visitor().page("/actuator/health").expect(200, 404);
        try (HttpClient client = HttpClient.newHttpClient()) {
            String base = "http://127.0.0.1:" + managementPort + "/actuator/";
            HttpResponse<String> figures = client.send(HttpRequest.newBuilder(URI.create(base + "prometheus")).build(), HttpResponse.BodyHandlers.ofString());
            assertThat(figures.statusCode()).isEqualTo(200);
            assertThat(figures.body()).contains("carevoyage_notifications_overdue 0", "carevoyage_webhooks_failed 0", "http_server_requests_seconds_bucket{", "le=\"0.5\"", "hikaricp_connections_pending{");
            assertThat(client.send(HttpRequest.newBuilder(URI.create(base + "env")).build(), HttpResponse.BodyHandlers.discarding()).statusCode()).as("nothing else is offered").isIn(401, 404);
        }
    }

    @Test
    void theApiDocumentationIsClosed() {
        journey.visitor().page("/v3/api-docs").expect(401, 404);
        journey.visitor().page("/swagger-ui/index.html").expect(401, 404);
        assertThat(journey.visitor().get("/public/treatments").expect(200).header("Content-Security-Policy")).isEqualTo("default-src 'none'; frame-ancestors 'none'");
    }
}
