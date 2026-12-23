package com.carevoyage.consultation.entity;

import com.carevoyage.common.crypto.EncryptedString;
import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "treatment_assessments")
public class TreatmentAssessment extends BaseEntity {
    private UUID consultationId;
    private UUID inquiryId;
    private UUID patientId;
    private UUID doctorId;

    @Enumerated(EnumType.STRING)
    private AssessmentOutcome outcome;

    @Convert(converter = EncryptedString.class)
    private String clinicalSummary;

    @Convert(converter = EncryptedString.class)
    private String proposedPlan;

    @Convert(converter = EncryptedString.class)
    private String requiredTests;

    @Convert(converter = EncryptedString.class)
    private String followUpInstructions;
    private Integer estimatedStayDays;
    private Integer estimatedRecoveryDays;
    private boolean tourismClearance;
    private Instant issuedAt;
}
