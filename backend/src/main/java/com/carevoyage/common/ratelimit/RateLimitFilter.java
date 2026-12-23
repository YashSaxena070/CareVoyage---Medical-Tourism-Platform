package com.carevoyage.common.ratelimit;

import com.carevoyage.common.cache.EphemeralStore;
import com.carevoyage.common.error.ProblemResponder;
import com.carevoyage.config.CareVoyageProperties;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.time.Duration;
import java.util.List;

/** Fixed-window limits per client address. Counters live in Redis when several instances run. */
@Slf4j
@Component
@RequiredArgsConstructor
public class RateLimitFilter extends OncePerRequestFilter {
    private record Rule(String method, String prefix, int limit, Duration window) {
    }

    private static final List<Rule> RULES = List.of(
            new Rule("POST", "/api/v1/auth/login", 10, Duration.ofMinutes(1)),
            new Rule("POST", "/api/v1/auth/mfa", 10, Duration.ofMinutes(1)),
            new Rule("POST", "/api/v1/auth/register", 8, Duration.ofMinutes(10)),
            new Rule("POST", "/api/v1/auth/verify-email", 10, Duration.ofMinutes(5)),
            new Rule("POST", "/api/v1/auth/resend-code", 5, Duration.ofMinutes(10)),
            new Rule("POST", "/api/v1/auth/forgot-password", 5, Duration.ofMinutes(10)),
            new Rule("POST", "/api/v1/auth/reset-password", 10, Duration.ofMinutes(10)),
            new Rule("POST", "/api/v1/public/leads", 5, Duration.ofMinutes(10)),
            new Rule("POST", "/api/v1/ai/", 20, Duration.ofMinutes(1)),
            new Rule("POST", "/api/v1/patient/documents", 30, Duration.ofMinutes(10)),
            new Rule("*", "/api/", 600, Duration.ofMinutes(1)));

    private final EphemeralStore store;
    private final ProblemResponder problems;
    private final CareVoyageProperties properties;

    /** The servlet path is already decoded. With the raw address, "/auth/%6Cogin" would avoid the limit of "/auth/login". */
    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !properties.security().rateLimitEnabled() || !request.getServletPath().startsWith("/api/") || isWebsiteServer(request);
    }

    /**
     * The website server reads the catalogue for all visitors, so it must not share the limit of one visitor.
     * Visitors never have an address of the private network: the proxy passes their real one on.
     */
    private static boolean isWebsiteServer(HttpServletRequest request) {
        return "GET".equals(request.getMethod()) && request.getServletPath().startsWith("/api/v1/public/") && isPrivate(request.getRemoteAddr());
    }

    private static boolean isPrivate(String address) {
        try {
            // Always an address and never a name, so nothing is looked up here
            InetAddress ip = InetAddress.getByName(address);
            return ip.isSiteLocalAddress() || ip.isLoopbackAddress() || (ip instanceof Inet6Address && (ip.getAddress()[0] & 0xfe) == 0xfc);
        } catch (UnknownHostException e) {
            return false;
        }
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        for (Rule rule : RULES) {
            if (("*".equals(rule.method()) || rule.method().equals(request.getMethod()))
                    && request.getServletPath().startsWith(rule.prefix())) {
                if (count(rule, request) > rule.limit()) {
                    response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(rule.window().toSeconds()));
                    problems.write(response, HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED", "Too many requests. Please wait a moment and try again.");
                    return;
                }
                break;
            }
        }
        chain.doFilter(request, response);
    }

    private long count(Rule rule, HttpServletRequest request) {
        try {
            return store.increment("rate:" + rule.prefix() + ":" + request.getRemoteAddr(), rule.window());
        } catch (RuntimeException e) {
            // Accounts keep their own lock after wrong passwords, so a broken limiter does not close the whole platform
            log.error("Requests are not limited at the moment: {}", e.getMessage());
            return 0;
        }
    }
}
