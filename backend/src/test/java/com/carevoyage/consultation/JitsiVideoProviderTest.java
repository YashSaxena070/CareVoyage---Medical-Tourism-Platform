package com.carevoyage.consultation;

import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.consultation.video.JitsiVideoProvider;
import com.carevoyage.support.TestSettings;

import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.SignedJWT;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import static org.assertj.core.api.Assertions.assertThat;

class JitsiVideoProviderTest {
    @Test
    void roomNamesCannotBeGuessed() {
        JitsiVideoProvider video = new JitsiVideoProvider(TestSettings.create(new CareVoyageProperties.Video("jitsi", "https://meet.example.org/", "", ""), TestSettings.mail("", "")));
        assertThat(video.createRoom()).matches("https://meet\\.example\\.org/carevoyage-[0-9a-f]{40}").isNotEqualTo(video.createRoom());
        assertThat(video.joinUrl("https://meet.example.org/carevoyage-1", "Dr Test", true, Instant.now())).as("no token without a private server").isEqualTo("https://meet.example.org/carevoyage-1");
    }

    @Test
    void aPrivateServerReceivesASignedTokenForOneRoom() throws Exception {
        String secret = "video-secret-that-is-long-enough-0123456789";
        JitsiVideoProvider video = new JitsiVideoProvider(TestSettings.create(new CareVoyageProperties.Video("jitsi", "https://meet.example.org", "carevoyage", secret), TestSettings.mail("", "")));
        Instant until = Instant.now().plusSeconds(3600).truncatedTo(ChronoUnit.SECONDS);
        SignedJWT token = SignedJWT.parse(video.joinUrl("https://meet.example.org/carevoyage-1", "Patient", false, until).split("jwt=")[1]);
        assertThat(token.verify(new MACVerifier(secret))).isTrue();
        assertThat(token.getJWTClaimsSet().getStringClaim("room")).isEqualTo("carevoyage-1");
        assertThat(token.getJWTClaimsSet().getBooleanClaim("moderator")).isFalse();
        assertThat(token.getJWTClaimsSet().getExpirationTime().toInstant()).isEqualTo(until);
    }
}
