package com.carevoyage.auth;

import com.carevoyage.auth.service.Totp;
import com.carevoyage.support.Api;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.Journey;
import com.carevoyage.support.Person;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class TwoStepVerificationIT extends ApiTest {
    private record Protected(Person person, String secret, List<String> recoveryCodes) {
    }

    private Protected switchedOn(String name) {
        Person person = journey.patient(name);
        String secret = person.api().post("/auth/mfa/setup").expect(200).text("/secret");
        person.api().post("/auth/mfa/enable", Map.of("code", "000000".equals(code(secret)) ? "111111" : "000000")).refused(400, "INVALID_CODE");
        return new Protected(person, secret, person.api().post("/auth/mfa/enable", Map.of("code", code(secret))).expect(200).each("/recoveryCodes", ""));
    }

    private String code(String secret) {
        return Totp.code(secret, clock.instant().getEpochSecond() / Totp.STEP_SECONDS);
    }

    /** Answers with the first step done. */
    private Api.Reply passwordAccepted(Api api, Person person) {
        Api.Reply reply = api.post("/auth/login", Map.of("email", person.email(), "password", Journey.PASSWORD)).expect(200);
        assertThat(reply.text("/status")).isEqualTo("MFA_REQUIRED");
        assertThat(reply.text("/accessToken")).isNull();
        assertThat(api.cookie("cv_refresh")).as("no session before the second step").isNull();
        return reply;
    }

    @Test
    void thePasswordAloneIsNotEnough() {
        Protected account = switchedOn("Second Step");
        assertThat(text("SELECT mfa_secret FROM users WHERE email = ?", account.person().email())).as("stored encrypted").startsWith("v1:").doesNotContain(account.secret());
        Api api = journey.visitor();
        String challenge = passwordAccepted(api, account.person()).text("/challengeToken");
        journey.visitor().token(challenge).get("/auth/me").expect(401);
        clock.advance(Duration.ofSeconds(60));
        String code = code(account.secret());
        assertThat(api.post("/auth/mfa/verify", Map.of("mfaToken", challenge, "code", code)).expect(200).text("/status")).isEqualTo("AUTHENTICATED");

        String second = passwordAccepted(journey.visitor(), account.person()).text("/challengeToken");
        api.post("/auth/mfa/verify", Map.of("mfaToken", second, "code", code)).refused(401, "INVALID_CODE");
    }

    @Test
    void aRecoveryCodeWorksOnce() {
        Protected account = switchedOn("Lost Phone");
        assertThat(account.recoveryCodes()).hasSize(8);
        Api api = journey.visitor();
        String challenge = passwordAccepted(api, account.person()).text("/challengeToken");
        api.post("/auth/mfa/verify", Map.of("mfaToken", challenge, "code", account.recoveryCodes().getFirst())).expect(200);
        api.post("/auth/mfa/verify", Map.of("mfaToken", challenge, "code", account.recoveryCodes().getFirst())).refused(401, "INVALID_CODE");
    }

    @Test
    void guessingIsLimitedPerAccount() {
        Protected account = switchedOn("Guessed Account");
        String challenge = passwordAccepted(journey.visitor(), account.person()).text("/challengeToken");
        clock.advance(Duration.ofSeconds(60));
        String right = code(account.secret());
        for (int i = 0; i < 5; i++) {
            String wrong = String.format("%06d", (Integer.parseInt(right) + 1000 + i) % 1_000_000);
            // Every attempt comes from another network address
            journey.visitor().header("X-Forwarded-For", "203.0.113." + i).post("/auth/mfa/verify", Map.of("mfaToken", challenge, "code", wrong)).refused(401, "INVALID_CODE");
        }
        journey.visitor().post("/auth/mfa/verify", Map.of("mfaToken", challenge, "code", right)).refused(423, "ACCOUNT_LOCKED");
    }

    @Test
    void switchingOffNeedsPasswordAndCode() {
        Protected account = switchedOn("Switching Off");
        Api api = account.person().api();
        api.post("/auth/mfa/disable", Map.of("password", "wrong", "code", account.recoveryCodes().get(0))).refused(400, "INVALID_CODE");
        api.post("/auth/mfa/disable", Map.of("password", Journey.PASSWORD, "code", account.recoveryCodes().get(1))).expect(200);
        assertThat(api.get("/auth/me").at("/mfaEnabled").asBoolean()).isFalse();
    }
}
