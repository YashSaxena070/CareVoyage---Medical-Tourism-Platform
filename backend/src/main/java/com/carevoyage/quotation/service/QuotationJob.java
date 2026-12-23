package com.carevoyage.quotation.service;

import com.carevoyage.common.job.JobLock;

import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class QuotationJob {
    private final QuotationServiceImpl quotations;
    private final JobLock lock;

    @Scheduled(cron = "0 15 0 * * *", zone = "UTC")
    public void run() {
        lock.runExclusive("quotation-expiry", quotations::expire);
    }
}
