package com.carevoyage.payment.service;

import com.carevoyage.common.job.JobLock;

import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class PaymentReconciliationJob {
    private final PaymentService payments;
    private final JobLock lock;

    @Scheduled(initialDelayString = "PT3M", fixedDelayString = "PT15M")
    public void run() {
        lock.runExclusive("payment-reconciliation", payments::reconcile);
    }
}
