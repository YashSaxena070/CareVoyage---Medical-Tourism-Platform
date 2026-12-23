package com.carevoyage.config;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.List;

/** Refuses to start production with development shortcuts. */
@Component
@Profile("prod")
@RequiredArgsConstructor
public class ProductionReadinessCheck implements InitializingBean {
    private final CareVoyageProperties properties;

    @Override
    public void afterPropertiesSet() {
        List<String> problems = findProblems(properties);
        if (!problems.isEmpty()) {
            throw new IllegalStateException("Production start refused:\n - " + String.join("\n - ", problems));
        }
    }

    static List<String> findProblems(CareVoyageProperties p) {
        List<String> problems = new ArrayList<>();
        check(problems, p.security().jwtSecret().contains("dev-only"), "JWT_SECRET still has its development value");
        check(problems, p.security().encryptionKey().contains("dev-only"), "ENCRYPTION_KEY still has its development value");
        check(problems, p.payments().webhookSecret().contains("dev-only"), "PAYMENT_WEBHOOK_SECRET still has its development value");
        check(problems, p.ai().enabled() && (p.ai().internalToken().contains("dev-only") || p.ai().internalToken().length() < 32), "AI_INTERNAL_TOKEN must be a random value of at least 32 characters");
        check(problems, !p.security().cookieSecure(), "COOKIE_SECURE must be true");
        check(problems, !p.security().mfaEnforced(), "MFA_ENFORCED must be true");
        check(problems, !p.security().rateLimitEnabled(), "RATE_LIMIT_ENABLED must be true");
        check(problems, !p.publicUrl().startsWith("https://"), "PUBLIC_URL must use https");
        check(problems, !"s3".equals(p.storage().provider()), "STORAGE_PROVIDER must be s3");
        check(problems, !p.storage().encrypt() && !StringUtils.hasText(p.storage().kmsKeyId()), "S3_ENCRYPT must be true");
        check(problems, !"clamav".equals(p.malware().provider()), "MALWARE_PROVIDER must be clamav");
        check(problems, !"razorpay".equals(p.payments().provider()), "PAYMENT_PROVIDER must be razorpay");
        check(problems, p.video().baseUrl().contains("meet.jit.si"), "VIDEO_BASE_URL must be your own video server, meet.jit.si is open to everybody");
        check(problems, !p.mail().enabled(), "MAIL_ENABLED must be true, otherwise nobody can verify an email address");
        check(problems, !p.redis().enabled(), "REDIS_ENABLED must be true so that limits are shared between instances");
        check(problems, p.demo().enabled(), "DEMO_ENABLED must be false");
        return problems;
    }

    private static void check(List<String> problems, boolean bad, String message) {
        if (bad) {
            problems.add(message);
        }
    }
}
