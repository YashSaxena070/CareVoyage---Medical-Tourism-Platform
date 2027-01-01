package com.carevoyage.medicaldocument.entity;

import com.carevoyage.common.entity.BaseEntity;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "medical_documents")
public class MedicalDocument extends BaseEntity {
    private UUID patientId;
    private UUID uploadedBy;

    @Enumerated(EnumType.STRING)
    private DocumentCategory category;

    @Enumerated(EnumType.STRING)
    private DocumentType documentType;
    private String originalFilename;
    private String contentType;
    private long sizeBytes;
    private String sha256;
    private String storageKey;

    @Enumerated(EnumType.STRING)
    private ScanStatus scanStatus;
    private LocalDate reportDate;
    private Instant retentionUntil;
    private Instant deletedAt;
    private UUID deletedBy;
    private Instant purgedAt;
    /** Unknown for pictures and for files that could not be read. */
    private Integer pageCount;

    @Enumerated(EnumType.STRING)
    private DocumentReviewStatus reviewStatus = DocumentReviewStatus.PENDING;
    private String reviewReason;
    private UUID reviewedBy;
    private Instant reviewedAt;
    /** The rejected document that this one was sent for. */
    private UUID replacesId;
}
