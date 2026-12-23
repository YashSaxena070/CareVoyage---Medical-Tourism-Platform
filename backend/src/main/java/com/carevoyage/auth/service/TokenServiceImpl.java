package com.carevoyage.auth.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.auth.entity.RefreshToken;
import com.carevoyage.auth.repository.RefreshTokenRepository;
import com.carevoyage.auth.service.TokenService.ClientInfo;
import com.carevoyage.auth.service.TokenService.IssuedSession;
import com.carevoyage.common.cache.EphemeralStore;
import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.security.AuthUserConverter;
import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.entity.UserStatus;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class TokenServiceImpl implements TokenService {
    /** Two browser tabs may refresh at the same moment. That is not theft. */
    private static final Duration CONCURRENT_USE_GRACE = Duration.ofSeconds(15);

    private final RefreshTokenRepository tokens;
    private final JwtEncoder encoder;
    private final JwtDecoder decoder;
    private final CareVoyageProperties properties;
    private final EphemeralStore store;
    private final AuditService audit;
    private final Clock clock;

    @Override
    @Transactional
    public IssuedSession startSession(User user, ClientInfo client) {
        return issue(user, UUID.randomUUID(), client);
    }

    @Override
    @Transactional(noRollbackFor = ApiException.class)
    public IssuedSession rotate(String refreshToken, ClientInfo client) {
        Instant now = clock.instant();
        RefreshToken current = tokens.findForRotation(Hashing.sha256Hex(refreshToken))
                .orElseThrow(() -> ApiException.unauthorized("SESSION_EXPIRED", "Please sign in again."));
        if (current.getRevokedAt() != null || current.getExpiresAt().isBefore(now)) {
            throw ApiException.unauthorized("SESSION_EXPIRED", "Please sign in again.");
        }
        User user = current.getUser();
        if (user.getStatus() != UserStatus.ACTIVE) {
            revokeFamily(current.getFamilyId(), "ACCOUNT_INACTIVE");
            throw ApiException.unauthorized("SESSION_EXPIRED", "Please sign in again.");
        }
        if (current.getRotatedAt() != null && current.getRotatedAt().plus(CONCURRENT_USE_GRACE).isBefore(now)) {
            log.warn("Refresh token reuse detected for user {}", user.getId());
            UUID userId = user.getId();
            revokeFamily(current.getFamilyId(), "TOKEN_REUSE");
            audit.record(null, "TOKEN_REUSE_DETECTED", "user", userId, null, "A used refresh token was presented again. The session was ended.");
            throw ApiException.unauthorized("SESSION_REVOKED", "This session was ended for your security. Please sign in again.");
        }
        if (current.getRotatedAt() == null) {
            current.setRotatedAt(now);
        }
        return issue(user, current.getFamilyId(), client);
    }

    private IssuedSession issue(User user, UUID family, ClientInfo client) {
        Instant now = clock.instant();
        String raw = Hashing.randomToken(48);
        RefreshToken token = new RefreshToken();
        token.setUser(user);
        token.setFamilyId(family);
        token.setTokenHash(Hashing.sha256Hex(raw));
        token.setExpiresAt(now.plus(properties.security().refreshTokenTtl()));
        token.setUserAgent(client.userAgent() == null ? null : client.userAgent().substring(0, Math.min(300, client.userAgent().length())));
        token.setIpAddress(client.ipAddress());
        tokens.save(token);

        Duration ttl = properties.security().accessTokenTtl();
        JwtClaimsSet claims = JwtClaimsSet.builder().issuer("carevoyage").subject(user.getId().toString())
                .audience(List.of(AuthUserConverter.API_AUDIENCE)).issuedAt(now).expiresAt(now.plus(ttl))
                .claim("sid", family.toString()).claim("role", user.getRole().getCode().name()).build();
        return new IssuedSession(encode(claims), ttl.toSeconds(), raw, family, user);
    }

    @Override
    @Transactional
    public void revokeByToken(String refreshToken, String reason) {
        tokens.findForRotation(Hashing.sha256Hex(refreshToken)).ifPresent(t -> revokeFamily(t.getFamilyId(), reason));
    }

    @Override
    @Transactional
    public void revokeSession(UUID userId, UUID familyId, String reason) {
        if (!tokens.findActiveFamilies(userId, clock.instant()).contains(familyId)) {
            throw ApiException.notFound("The session");
        }
        revokeFamily(familyId, reason);
    }

    @Override
    @Transactional
    public void revokeAll(UUID userId, String reason) {
        tokens.findActiveFamilies(userId, clock.instant()).forEach(family -> revokeFamily(family, reason));
    }

    private void revokeFamily(UUID family, String reason) {
        tokens.revokeFamily(family, clock.instant(), reason);
        // Access tokens that are still valid stop working immediately
        store.put(AuthUserConverter.revokedKey(family), reason, properties.security().accessTokenTtl().plusMinutes(1));
    }

    @Override
    public String challenge(User user, String audience, Duration ttl) {
        Instant now = clock.instant();
        return encode(JwtClaimsSet.builder().issuer("carevoyage").subject(user.getId().toString()).audience(List.of(audience))
                .issuedAt(now).expiresAt(now.plus(ttl)).build());
    }

    @Override
    public UUID readChallenge(String token, String audience) {
        try {
            Jwt jwt = decoder.decode(token);
            if (jwt.getAudience() != null && jwt.getAudience().contains(audience)) {
                return UUID.fromString(jwt.getSubject());
            }
        } catch (JwtException e) {
            log.debug("Challenge token rejected: {}", e.getMessage());
        }
        throw ApiException.unauthorized("CHALLENGE_EXPIRED", "This step has expired. Please sign in again.");
    }

    private String encode(JwtClaimsSet claims) {
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
    }

    @Scheduled(cron = "0 20 3 * * *")
    @Transactional
    public void removeExpired() {
        tokens.deleteExpired(clock.instant().minus(Duration.ofDays(30)));
    }
}
