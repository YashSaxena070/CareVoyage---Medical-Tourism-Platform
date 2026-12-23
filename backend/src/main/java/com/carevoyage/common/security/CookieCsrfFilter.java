package com.carevoyage.common.security;

import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.common.error.ProblemResponder;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Set;

/** Double-submit check for the endpoints that are authenticated by the refresh cookie. */
@Component
@RequiredArgsConstructor
public class CookieCsrfFilter extends OncePerRequestFilter {
    public static final String CSRF_COOKIE = "cv_csrf";
    public static final String CSRF_HEADER = "X-CSRF-Token";
    private static final Set<String> COOKIE_ENDPOINTS = Set.of("/api/v1/auth/refresh", "/api/v1/auth/logout");

    private final ProblemResponder problems;

    /** The servlet path is already decoded, so an unusual spelling of the address cannot avoid the check. */
    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !COOKIE_ENDPOINTS.contains(request.getServletPath());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader(CSRF_HEADER);
        String cookie = null;
        if (request.getCookies() != null) {
            for (Cookie c : request.getCookies()) {
                if (CSRF_COOKIE.equals(c.getName())) {
                    cookie = c.getValue();
                }
            }
        }
        if (header == null || cookie == null || !Hashing.constantTimeEquals(header, cookie)) {
            problems.write(response, HttpStatus.FORBIDDEN, "CSRF_FAILED", "The security check failed. Reload the page and try again.");
            return;
        }
        chain.doFilter(request, response);
    }
}
