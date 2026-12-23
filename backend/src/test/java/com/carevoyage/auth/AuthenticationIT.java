package com.carevoyage.auth;

import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.support.Api;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.Journey;
import com.carevoyage.support.Person;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.PlainJWT;
import com.nimbusds.jwt.SignedJWT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Date;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** Registration, sign-in, token rotation, sessions and passwords. */
class AuthenticationIT extends ApiTest {
    private static final Duration PAST_THE_GRACE_PERIOD = Duration.ofSeconds(16);

    @Autowired
    CareVoyageProperties properties;

    @Test
    void registrationChecksEveryField() {
        Map<String, Object> form = journey.registration(Journey.address());
        form.put("password", "password");
        form.put("phone", "call me");
        form.remove("acceptTerms");
        Api.Reply reply = journey.visitor().post("/auth/register", form).refused(400, "VALIDATION_FAILED");
        assertThat(reply.at("/fieldErrors").propertyNames()).contains("password", "phone", "acceptTerms");
    }

    @Test
    void childrenCannotHoldAnAccount() {
        Map<String, Object> form = journey.registration(Journey.address());
        form.put("dateOfBirth", LocalDate.now().minusYears(17));
        journey.visitor().post("/auth/register", form).refused(400, "ADULT_REQUIRED");
    }

    @Test
    void theEmailAddressMustBeConfirmedBeforeTheFirstSignIn() {
        String email = Journey.address();
        Api visitor = journey.visitor();
        visitor.post("/auth/register", journey.registration(email)).expect(202);
        visitor.post("/auth/login", Map.of("email", email, "password", Journey.PASSWORD)).refused(403, "EMAIL_NOT_VERIFIED");
        Api.Reply reply = visitor.post("/auth/verify-email", Map.of("email", email, "code", journey.code(email))).expect(200);
        assertThat(reply.text("/account/role")).isEqualTo("PATIENT");
        assertThat(reply.each("/account/permissions", "")).containsExactly("patient.self");
        visitor.token(reply.text("/accessToken")).get("/patient/dashboard").expect(200);
    }

    @Test
    void aGuessedCodeRunsOutOfAttempts() {
        String email = Journey.address();
        Api visitor = journey.visitor();
        visitor.post("/auth/register", journey.registration(email)).expect(202);
        String code = journey.code(email);
        String wrong = code.equals("111111") ? "222222" : "111111";
        for (int i = 0; i < 5; i++) {
            visitor.post("/auth/verify-email", Map.of("email", email, "code", wrong)).refused(400, "INVALID_CODE");
        }
        visitor.post("/auth/verify-email", Map.of("email", email, "code", code)).refused(400, "INVALID_CODE");
        visitor.post("/auth/resend-code", Map.of("email", email)).expect(202);
        visitor.post("/auth/verify-email", Map.of("email", email, "code", journey.code(email))).expect(200);
    }

    @Test
    void anExpiredCodeIsRefused() {
        String email = Journey.address();
        journey.visitor().post("/auth/register", journey.registration(email)).expect(202);
        String code = journey.code(email);
        clock.advance(Duration.ofMinutes(16));
        journey.visitor().post("/auth/verify-email", Map.of("email", email, "code", code)).refused(400, "INVALID_CODE");
    }

    @Test
    void nobodyCanFindOutWhichAddressesHaveAnAccount() {
        Person known = journey.patient("Known Person");
        Api visitor = journey.visitor();
        Api.Reply again = visitor.post("/auth/register", journey.registration(known.email())).expect(202);
        Api.Reply fresh = visitor.post("/auth/register", journey.registration(Journey.address())).expect(202);
        assertThat(again.body()).isEqualTo(fresh.body());
        assertThat(visitor.post("/auth/forgot-password", Map.of("email", known.email())).expect(202).body())
                .isEqualTo(visitor.post("/auth/forgot-password", Map.of("email", "nobody-here@example.com")).expect(202).body());
        assertThat(visitor.post("/auth/login", Map.of("email", known.email(), "password", "Wrong-Pass-1")).refused(401, "INVALID_CREDENTIALS").text("/detail"))
                .isEqualTo(visitor.post("/auth/login", Map.of("email", "nobody-here@example.com", "password", "Wrong-Pass-1")).refused(401, "INVALID_CREDENTIALS").text("/detail"));
        assertThat(count("SELECT count(*) FROM users WHERE email = ?", known.email())).isOne();
    }

    @Test
    void theRefreshTokenRotatesAndNeedsTheCsrfHeader() {
        Person person = journey.patient("Refresh Person");
        Api api = person.api();
        String first = api.cookie("cv_refresh");
        api.post("/auth/refresh").refused(403, "CSRF_FAILED");
        api.post("/auth/%72efresh").refused(403, "CSRF_FAILED");
        Api.Reply reply = api.header("X-CSRF-Token", api.cookie("cv_csrf")).post("/auth/refresh").expect(200);
        assertThat(api.cookie("cv_refresh")).isNotEqualTo(first);
        assertThat(reply.headers().allValues("Set-Cookie")).anySatisfy(cookie -> assertThat(cookie).startsWith("cv_refresh=").contains("HttpOnly", "SameSite=Strict", "Path=/api/v1/auth"));
        assertThat(text("SELECT string_agg(token_hash, ' ') FROM refresh_tokens")).as("only hashes are stored").doesNotContain(first, api.cookie("cv_refresh"));
        journey.visitor().token(reply.text("/accessToken")).get("/auth/me").expect(200);
    }

    @Test
    void twoTabsMayRefreshAtTheSameMoment() {
        Api api = journey.patient("Two Tabs").api();
        String refresh = api.cookie("cv_refresh");
        String csrf = api.cookie("cv_csrf");
        for (int tab = 0; tab < 2; tab++) {
            journey.visitor().cookie("cv_refresh", refresh).cookie("cv_csrf", csrf).header("X-CSRF-Token", csrf).post("/auth/refresh").expect(200);
        }
    }

    @Test
    void aStolenRefreshTokenEndsTheWholeSession() {
        Api victim = journey.patient("Token Victim").api();
        String stolen = victim.cookie("cv_refresh");
        String csrf = victim.cookie("cv_csrf");
        victim.token(victim.header("X-CSRF-Token", csrf).post("/auth/refresh").expect(200).text("/accessToken"));
        clock.advance(PAST_THE_GRACE_PERIOD);
        journey.visitor().cookie("cv_refresh", stolen).cookie("cv_csrf", csrf).header("X-CSRF-Token", csrf).post("/auth/refresh").refused(401, "SESSION_REVOKED");
        victim.get("/auth/me").expect(401);
        victim.header("X-CSRF-Token", victim.cookie("cv_csrf")).post("/auth/refresh").expect(401);
        assertThat(count("SELECT count(*) FROM audit_logs WHERE action = 'TOKEN_REUSE_DETECTED'")).isPositive();
    }

    @Test
    void signingOutEndsTheSessionAtOnce() {
        Api api = journey.patient("Leaving Person").api();
        api.header("X-CSRF-Token", api.cookie("cv_csrf")).post("/auth/logout").expect(204);
        api.get("/patient/dashboard").expect(401);
        assertThat(api.cookie("cv_refresh")).isNull();
    }

    @Test
    void sessionsCanBeListedAndEndedOneByOne() {
        Person person = journey.patient("Two Devices");
        Api phone = journey.visitor();
        phone.token(phone.post("/auth/login", Map.of("email", person.email(), "password", Journey.PASSWORD)).ok().text("/accessToken"));
        Api.Reply sessions = person.api().get("/auth/sessions").expect(200);
        assertThat(sessions.each("", "/current")).containsExactlyInAnyOrder("true", "false");
        person.api().delete("/auth/sessions/" + sessions.find("", "/current", false).path("id").asString()).expect(204);
        phone.get("/auth/me").expect(401);
        person.api().get("/auth/me").expect(200);
        person.api().delete("/auth/sessions/" + UUID.randomUUID()).expect(404);
    }

    @Test
    void repeatedWrongPasswordsLockTheAccountForAWhile() {
        Person person = journey.patient("Locked Person");
        for (int i = 0; i < 5; i++) {
            journey.visitor().post("/auth/login", Map.of("email", person.email(), "password", "Wrong-Pass-" + i)).refused(401, "INVALID_CREDENTIALS");
        }
        Map<String, String> correct = Map.of("email", person.email(), "password", Journey.PASSWORD);
        journey.visitor().post("/auth/login", correct).refused(423, "ACCOUNT_LOCKED");
        clock.advance(Duration.ofMinutes(16));
        journey.visitor().post("/auth/login", correct).expect(200);
    }

    @Test
    void aPasswordResetWorksOnceAndEndsEverySession() {
        Person person = journey.patient("Forgetful Person");
        Api visitor = journey.visitor();
        visitor.post("/auth/forgot-password", Map.of("email", person.email())).expect(202);
        String code = journey.code(person.email());
        visitor.post("/auth/reset-password", Map.of("email", person.email(), "code", code, "newPassword", "short")).refused(400, "VALIDATION_FAILED");
        visitor.post("/auth/reset-password", Map.of("email", person.email(), "code", code, "newPassword", "Another-Pass-88")).expect(200);
        visitor.post("/auth/reset-password", Map.of("email", person.email(), "code", code, "newPassword", "Third-Pass-99")).refused(400, "INVALID_CODE");
        person.api().get("/auth/me").expect(401);
        visitor.post("/auth/login", Map.of("email", person.email(), "password", Journey.PASSWORD)).refused(401, "INVALID_CREDENTIALS");
        visitor.post("/auth/login", Map.of("email", person.email(), "password", "Another-Pass-88")).expect(200);
        assertThat(text("SELECT password_hash FROM users WHERE email = ?", person.email())).startsWith("$argon2id$");
    }

    @Test
    void changingThePasswordNeedsTheOldOne() {
        Person person = journey.patient("Careful Person");
        person.api().post("/auth/change-password", Map.of("currentPassword", "nope", "newPassword", "Another-Pass-88")).refused(400, "WRONG_PASSWORD");
        person.api().post("/auth/change-password", Map.of("currentPassword", Journey.PASSWORD, "newPassword", "Another-Pass-88")).expect(200);
        person.api().get("/auth/me").expect(401);
    }

    @Test
    void sentCodesDoNotStayInTheNotificationHistory() {
        Person person = journey.patient("Private Codes");
        assertThat(count("SELECT count(*) FROM notifications WHERE recipient = ? AND (title ~ '\\d{6}' OR body ~ '\\d{6}')", person.email())).isZero();
    }

    @Test
    void forgedTokensAreRefused() throws Exception {
        Person person = journey.patient("Forged Person");
        SignedJWT original = SignedJWT.parse(person.api().token());
        JWTClaimsSet claims = original.getJWTClaimsSet();
        SignedJWT otherKey = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
        otherKey.sign(new MACSigner("another-secret-that-is-long-enough-0123456789"));
        journey.visitor().token(otherKey.serialize()).get("/auth/me").expect(401);
        journey.visitor().token(new PlainJWT(claims).serialize()).get("/auth/me").expect(401);
        journey.visitor().token("not-a-token").get("/auth/me").expect(401);

        SignedJWT expired = signed(new JWTClaimsSet.Builder(claims).expirationTime(Date.from(Instant.now().minusSeconds(3600))).build());
        journey.visitor().token(expired.serialize()).get("/auth/me").expect(401);
    }

    @Test
    void theRoleComesFromTheDatabaseAndNotFromTheToken() throws Exception {
        Person person = journey.patient("Ambitious Person");
        JWTClaimsSet claims = new JWTClaimsSet.Builder(SignedJWT.parse(person.api().token()).getJWTClaimsSet()).claim("role", "SUPER_ADMIN").build();
        Api api = journey.visitor().token(signed(claims).serialize());
        assertThat(api.get("/auth/me").expect(200).text("/role")).isEqualTo("PATIENT");
        api.get("/admin/users").refused(403, "ACCESS_DENIED");
    }

    private SignedJWT signed(JWTClaimsSet claims) throws Exception {
        SignedJWT token = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
        token.sign(new MACSigner(properties.security().jwtSecret()));
        return token;
    }
}
