package com.carevoyage.medicaldocument.dto;

import com.carevoyage.medicaldocument.entity.DocumentCategory;
import com.carevoyage.medicaldocument.entity.DocumentReviewStatus;
import com.carevoyage.medicaldocument.entity.DocumentType;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class DocumentDtos {
    private DocumentDtos() {
    }

    public record DocumentView(UUID id, DocumentCategory category, DocumentType type, String filename, String contentType, long sizeBytes,
                               @Nullable LocalDate reportDate, Instant uploadedAt, @Nullable String uploadedBy, boolean uploadedByPatient, @Nullable Instant retentionUntil,
                               DocumentReviewStatus reviewStatus, @Nullable String reviewReason, @Nullable Instant reviewedAt, boolean replaced, @Nullable Integer pageCount) {
    }

    /** The reason tells the patient what has to be better. It is needed for a rejection only. */
    public record DocumentReview(@NotNull DocumentReviewStatus status, @Size(max = 500) String reason) {
    }

    /** Works once per request for a very short time. Never store or share it. */
    public record DownloadLink(String url, String filename, String contentType, Instant expiresAt) {
    }
}
