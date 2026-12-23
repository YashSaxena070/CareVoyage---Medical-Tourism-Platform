package com.carevoyage.common;

import com.carevoyage.auth.service.Totp;
import com.carevoyage.common.crypto.CryptoService;
import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.support.TestSettings;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CryptoTest {
    private final CryptoService crypto = new CryptoService(TestSettings.create());

    @Test
    void encryptedTextIsDifferentEachTimeAndCanBeRead() {
        String one = crypto.encryptText("Diabète, مرض السكري");
        String two = crypto.encryptText("Diabète, مرض السكري");
        assertThat(one).startsWith("v1:").isNotEqualTo(two);
        assertThat(crypto.decryptText(one)).isEqualTo("Diabète, مرض السكري").isEqualTo(crypto.decryptText(two));
    }

    @Test
    void changedDataIsNoticed() {
        byte[] sealed = crypto.encrypt("blood group 0".getBytes(StandardCharsets.UTF_8));
        sealed[sealed.length - 1] ^= 1;
        assertThatThrownBy(() -> crypto.decrypt(sealed)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> crypto.decryptText("plain text")).isInstanceOf(IllegalStateException.class);
    }

    /** Published test values: RFC 4231 case 2 and FIPS 180. */
    @Test
    void hashesFollowTheStandard() {
        assertThat(Hashing.hmacSha256Hex("Jefe", "what do ya want for nothing?".getBytes(StandardCharsets.US_ASCII))).isEqualTo("5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
        assertThat(Hashing.sha256Hex("abc")).isEqualTo("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        assertThat(Hashing.constantTimeEquals("same", "same")).isTrue();
        assertThat(Hashing.constantTimeEquals("same", "Same")).isFalse();
        assertThat(IntStream.range(0, 200).mapToObj(i -> Hashing.numericCode(6))).allMatch(code -> code.matches("\\d{6}"));
    }

    /** RFC 6238, appendix B, shortened to six digits. The secret is "12345678901234567890". */
    @ParameterizedTest
    @CsvSource({"59, 287082", "1111111109, 081804", "1111111111, 050471", "1234567890, 005924", "2000000000, 279037", "20000000000, 353130"})
    void authenticatorCodesFollowTheStandard(long seconds, String code) {
        String secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
        assertThat(Totp.code(secret, seconds / Totp.STEP_SECONDS)).isEqualTo(code);
        assertThat(Totp.matchingStep(secret, code, Instant.ofEpochSecond(seconds + 30))).as("one step of clock drift is fine").isEqualTo(seconds / Totp.STEP_SECONDS);
        assertThat(Totp.matchingStep(secret, code, Instant.ofEpochSecond(seconds + 90))).as("three steps are not").isEqualTo(-1);
    }

    @Test
    void newAuthenticatorSecretsWorkInCommonApps() {
        assertThat(Totp.newSecret()).matches("[A-Z2-7]{32}").isNotEqualTo(Totp.newSecret());
    }
}
