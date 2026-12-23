package com.carevoyage.auth.web;

import com.carevoyage.auth.service.TokenService.IssuedSession;
import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.common.security.CookieCsrfFilter;
import com.carevoyage.config.CareVoyageProperties;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.time.Duration;

/** Writes the refresh token where JavaScript cannot read it, and the CSRF value where it can. */
@Component
@RequiredArgsConstructor
public class SessionCookies {
    public static final String REFRESH = "cv_refresh";
    /** Holds only the role name, so the website can redirect before a page renders. It grants nothing. */
    public static final String MARKER = "cv_session";

    private final CareVoyageProperties properties;

    public HttpHeaders start(IssuedSession session) {
        Duration ttl = properties.security().refreshTokenTtl();
        HttpHeaders headers = new HttpHeaders();
        headers.add(HttpHeaders.SET_COOKIE, cookie(REFRESH, session.refreshToken(), "/api/v1/auth", true, ttl));
        headers.add(HttpHeaders.SET_COOKIE, cookie(CookieCsrfFilter.CSRF_COOKIE, Hashing.randomToken(24), "/", false, ttl));
        headers.add(HttpHeaders.SET_COOKIE, cookie(MARKER, session.user().getRole().getCode().name(), "/", true, ttl));
        return headers;
    }

    public HttpHeaders clear() {
        HttpHeaders headers = new HttpHeaders();
        headers.add(HttpHeaders.SET_COOKIE, cookie(REFRESH, "", "/api/v1/auth", true, Duration.ZERO));
        headers.add(HttpHeaders.SET_COOKIE, cookie(CookieCsrfFilter.CSRF_COOKIE, "", "/", false, Duration.ZERO));
        headers.add(HttpHeaders.SET_COOKIE, cookie(MARKER, "", "/", true, Duration.ZERO));
        return headers;
    }

    private String cookie(String name, String value, String path, boolean httpOnly, Duration ttl) {
        return ResponseCookie.from(name, value).path(path).httpOnly(httpOnly).secure(properties.security().cookieSecure())
                .sameSite("Strict").maxAge(ttl).build().toString();
    }
}
