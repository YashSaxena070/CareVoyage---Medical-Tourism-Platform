package com.carevoyage.medicaldocument.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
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
}
