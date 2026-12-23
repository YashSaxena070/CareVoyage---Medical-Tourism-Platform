package com.carevoyage.ai.entity;

import com.carevoyage.common.crypto.EncryptedString;
import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "document_extractions")
public class DocumentExtraction extends BaseEntity {
    private UUID documentId;
    private UUID requestedBy;

    @Enumerated(EnumType.STRING)
    private ExtractionStatus status;
    private String detectedType;

    /** Fields and summary as JSON. They can contain medical facts, so they are encrypted like the file itself. */
    @Convert(converter = EncryptedString.class)
    private String result;
    private String engine;
    private boolean aiGenerated;
    private String error;
}
