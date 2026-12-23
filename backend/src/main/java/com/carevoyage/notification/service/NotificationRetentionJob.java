package com.carevoyage.notification.service;

import com.carevoyage.common.job.JobLock;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Keeps the delivery log short: addresses go after 30 days, whole entries after two years. */
@Component
@RequiredArgsConstructor
public class NotificationRetentionJob {
    private final JdbcClient jdbc;
    private final JobLock lock;

    @Scheduled(cron = "0 40 2 * * *", zone = "UTC")
    public void run() {
        lock.runExclusive("notification-retention", this::purge);
    }

    void purge() {
        jdbc.sql("DELETE FROM notifications WHERE created_at < now() - interval '2 years'").update();
        jdbc.sql("""
                UPDATE notifications SET recipient = NULL, updated_at = now()
                WHERE recipient IS NOT NULL AND status <> 'QUEUED' AND created_at < now() - interval '30 days'""").update();
    }
}
