package com.carevoyage.common.security;

import com.carevoyage.common.cache.EphemeralStore;

import lombok.RequiredArgsConstructor;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** Turns a verified JWT into the current account. The role comes from the database, never from the token. */
@Component
@RequiredArgsConstructor
public class AuthUserConverter implements Converter<Jwt, AbstractAuthenticationToken> {
    public static final String API_AUDIENCE = "api";

    private final AuthUserLoader loader;
    private final EphemeralStore store;

    @Override
    public AbstractAuthenticationToken convert(Jwt jwt) {
        if (jwt.getAudience() == null || !jwt.getAudience().contains(API_AUDIENCE)) {
            throw new InvalidBearerTokenException("This token cannot be used for the API");
        }
        UUID sessionId = UUID.fromString(jwt.getClaimAsString("sid"));
        if (store.get(revokedKey(sessionId)).isPresent()) {
            throw new InvalidBearerTokenException("The session has ended");
        }
        AuthUser user = loader.load(UUID.fromString(jwt.getSubject()))
                .orElseThrow(() -> new InvalidBearerTokenException("The account is not active"));
        return new AuthUserAuthentication(user.withSession(sessionId), jwt);
    }

    public static String revokedKey(UUID sessionId) {
        return "revoked-session:" + sessionId;
    }
}
