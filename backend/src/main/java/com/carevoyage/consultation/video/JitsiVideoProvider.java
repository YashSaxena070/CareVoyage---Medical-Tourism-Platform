package com.carevoyage.consultation.video;

import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.config.CareVoyageProperties;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;

/**
 * Jitsi Meet. With an app ID and secret (private server) every participant gets a personal signed token.
 * Without them the room is protected by its random name only, which is not enough for real patients.
 */
@Component
@RequiredArgsConstructor
public class JitsiVideoProvider implements VideoProvider {
    private final CareVoyageProperties properties;

    @Override
    public String name() {
        return "jitsi";
    }

    @Override
    public String createRoom() {
        return properties.video().baseUrl().replaceAll("/+$", "") + "/carevoyage-" + HexFormat.of().formatHex(Hashing.randomBytes(20));
    }

    @Override
    public String joinUrl(String roomUrl, String displayName, boolean moderator, Instant validUntil) {
        CareVoyageProperties.Video video = properties.video();
        if (!StringUtils.hasText(video.appId()) || !StringUtils.hasText(video.appSecret())) {
            return roomUrl;
        }
        URI uri = URI.create(roomUrl);
        JWTClaimsSet claims = new JWTClaimsSet.Builder().audience("jitsi").issuer(video.appId()).subject(uri.getHost())
                .claim("room", uri.getPath().substring(1)).claim("context", Map.of("user", Map.of("name", displayName, "moderator", moderator)))
                .claim("moderator", moderator).expirationTime(java.util.Date.from(validUntil)).build();
        try {
            SignedJWT token = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
            token.sign(new MACSigner(video.appSecret().getBytes(StandardCharsets.UTF_8)));
            return roomUrl + "?jwt=" + token.serialize();
        } catch (JOSEException e) {
            throw new IllegalStateException("The meeting token could not be signed", e);
        }
    }
}
