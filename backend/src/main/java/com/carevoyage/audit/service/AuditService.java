package com.carevoyage.audit.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;

import org.jspecify.annotations.Nullable;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.UUID;

public interface AuditService {
    record AuditEntry(UUID id, Instant createdAt, String action, String entityType, @Nullable UUID entityId, @Nullable UUID patientId,
                      String summary, @Nullable String actorName, String actorRole, @Nullable String ipAddress) {
    }

    /** Every part may be null. Text looks at the summary, the action and the name of the person. The days are whole days in the zone. */
    record AuditFilter(String text, String action, String entityType, UUID patientId, LocalDate from, LocalDate to, ZoneId zone) {
        public static AuditFilter ofPatient(UUID patientId) {
            return new AuditFilter(null, null, null, patientId, null, null, ZoneOffset.UTC);
        }
    }

    /** Writes in the caller's transaction: no business change without its audit row. actor may be null for system jobs. */
    void record(AuthUser actor, String action, String entityType, UUID entityId, UUID patientId, String summary);

    PageResponse<AuditEntry> search(AuditFilter filter, int page, int size);
}
