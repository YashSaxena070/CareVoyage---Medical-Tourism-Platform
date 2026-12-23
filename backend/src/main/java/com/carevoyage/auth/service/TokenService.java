package com.carevoyage.auth.service;

import com.carevoyage.user.entity.User;

import java.time.Duration;
import java.util.UUID;

public interface TokenService {
    record ClientInfo(String userAgent, String ipAddress) {
    }

    record IssuedSession(String accessToken, long expiresInSeconds, String refreshToken, UUID familyId, User user) {
    }

    IssuedSession startSession(User user, ClientInfo client);

    /** Exchanges a refresh token for a new pair. Using an old token again ends the whole session. */
    IssuedSession rotate(String refreshToken, ClientInfo client);

    void revokeByToken(String refreshToken, String reason);

    void revokeSession(UUID userId, UUID familyId, String reason);

    void revokeAll(UUID userId, String reason);

    /** Short-lived single-purpose token used between password check and second factor. */
    String challenge(User user, String audience, Duration ttl);

    UUID readChallenge(String token, String audience);
}
