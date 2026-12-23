package com.carevoyage.analytics.service;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.binder.MeterBinder;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Figures for the people who watch the system, read by Prometheus on the management port. The alerts are in deploy/monitoring/alerts.yml.
 * They only count, so no personal data leaves the platform this way.
 */
@Component
@RequiredArgsConstructor
class OperationsMetrics implements MeterBinder {
    private final JdbcClient jdbc;

    @Override
    public void bindTo(MeterRegistry registry) {
        count(registry, "carevoyage.notifications.overdue", "Messages that should have left more than ten minutes ago",
                "notifications WHERE status = 'QUEUED' AND next_attempt_at < now() - interval '10 minutes'");
        count(registry, "carevoyage.notifications.failed", "Emails and WhatsApp messages of the last day that nobody received",
                "notifications WHERE status = 'FAILED' AND created_at > now() - interval '1 day'");
        count(registry, "carevoyage.webhooks.failed", "Messages of the payment provider of the last day that could not be processed",
                "payment_webhook_events WHERE status = 'FAILED' AND created_at > now() - interval '1 day'");
        count(registry, "carevoyage.payments.unsettled", "Payments that were started more than 26 hours ago and never reconciled",
                "payments WHERE status IN ('CREATED', 'AUTHORIZED') AND created_at < now() - interval '26 hours'");
        count(registry, "carevoyage.verifications.overdue", "Identity checks that have been waiting for more than two days",
                "identity_verifications WHERE status IN ('PENDING', 'UNDER_REVIEW') AND submitted_at < now() - interval '2 days'");
    }

    private void count(MeterRegistry registry, String name, String description, String what) {
        Gauge.builder(name, jdbc, db -> db.sql("SELECT count(*) FROM " + what).query(Long.class).single()).description(description).register(registry);
    }
}
