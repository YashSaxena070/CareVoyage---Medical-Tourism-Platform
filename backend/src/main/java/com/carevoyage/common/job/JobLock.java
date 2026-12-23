package com.carevoyage.common.job;

import io.micrometer.core.instrument.MeterRegistry;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/** Runs a scheduled job on one instance only, using a PostgreSQL advisory lock. */
@Slf4j
@Component
@RequiredArgsConstructor
public class JobLock {
    private final JdbcClient jdbc;
    private final TransactionTemplate transactions;
    private final MeterRegistry meters;

    public void runExclusive(String name, Runnable job) {
        String outcome = "done";
        try {
            transactions.executeWithoutResult(status -> {
                boolean locked = jdbc.sql("SELECT pg_try_advisory_xact_lock(hashtext(:name))").param("name", name)
                        .query(Boolean.class).single();
                if (locked) {
                    job.run();
                }
            });
        } catch (RuntimeException e) {
            log.error("Scheduled job {} failed", name, e);
            outcome = "failed";
        }
        meters.counter("carevoyage.jobs", "job", name, "outcome", outcome).increment();
    }
}
