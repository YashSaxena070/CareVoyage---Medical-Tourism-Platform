package com.carevoyage.consultation.service;

import com.carevoyage.common.job.JobLock;

import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ConsultationJob {
    private final ConsultationServiceImpl consultations;
    private final JobLock lock;

    @Scheduled(initialDelayString = "PT1M", fixedDelayString = "PT10M")
    public void run() {
        lock.runExclusive("consultation-offers", consultations::expireUnansweredOffers);
    }
}
