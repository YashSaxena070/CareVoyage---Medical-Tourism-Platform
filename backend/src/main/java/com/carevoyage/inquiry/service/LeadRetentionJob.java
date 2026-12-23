package com.carevoyage.inquiry.service;

import com.carevoyage.common.job.JobLock;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Website enquiries hold the contact details of people who never registered. Finished ones are deleted after a year. */
@Component
@RequiredArgsConstructor
public class LeadRetentionJob {
    private final JdbcClient jdbc;
    private final JobLock lock;

    @Scheduled(cron = "0 45 2 * * *", zone = "UTC")
    public void run() {
        lock.runExclusive("lead-retention", this::purge);
    }

    void purge() {
        jdbc.sql("DELETE FROM leads WHERE status IN ('CONVERTED', 'CLOSED') AND updated_at < now() - interval '1 year'").update();
    }
}
