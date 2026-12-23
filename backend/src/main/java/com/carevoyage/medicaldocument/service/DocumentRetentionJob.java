package com.carevoyage.medicaldocument.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.job.JobLock;
import com.carevoyage.common.storage.ObjectStorage;
import com.carevoyage.medicaldocument.entity.MedicalDocument;
import com.carevoyage.medicaldocument.repository.MedicalDocumentRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

/** Erases files whose retention period ended, and deleted files after a week. The record of the upload stays. */
@Slf4j
@Component
@RequiredArgsConstructor
public class DocumentRetentionJob {
    static final Duration GRACE = Duration.ofDays(7);

    private final MedicalDocumentRepository documents;
    private final ObjectStorage storage;
    private final AuditService audit;
    private final JobLock lock;
    private final JdbcClient jdbc;
    private final Clock clock;

    @Scheduled(cron = "0 30 2 * * *", zone = "UTC")
    public void run() {
        lock.runExclusive("document-retention", this::purge);
    }

    void purge() {
        Instant now = clock.instant();
        for (MedicalDocument d : documents.findPurgeable(now, now.minus(GRACE), PageRequest.of(0, 500))) {
            storage.delete(d.getStorageKey());
            jdbc.sql("DELETE FROM document_extractions WHERE document_id = :id").param("id", d.getId()).update();
            d.setPurgedAt(now);
            if (d.getDeletedAt() == null) {
                d.setDeletedAt(now);
            }
            audit.record(null, "DOCUMENT_ERASED", "medical_document", d.getId(), d.getPatientId(), "File erased under the retention policy");
        }
    }
}
