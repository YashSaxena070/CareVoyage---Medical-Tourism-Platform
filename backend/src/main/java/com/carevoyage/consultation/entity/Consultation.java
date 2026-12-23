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
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "consultations")
public class Consultation extends BaseEntity {
    private UUID inquiryId;
    private UUID caseId;
    private UUID patientId;
    private UUID hospitalId;
    private UUID doctorId;

    @Enumerated(EnumType.STRING)
    private ConsultationStatus status;
    private String language;
    private boolean interpreterRequired;
    private String noteToPatient;
    private BigDecimal feeInr = BigDecimal.ZERO;
    private Instant scheduledStart;
    private Instant scheduledEnd;
    private String meetingProvider;

    @Convert(converter = EncryptedString.class)
    private String meetingUrl;
    private Instant startedAt;
    private Instant completedAt;
    private String cancelReason;
    private Instant reminderDaySentAt;
    private Instant reminderHourSentAt;
}
