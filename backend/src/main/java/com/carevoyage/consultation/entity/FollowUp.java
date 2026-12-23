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
@Table(name = "follow_ups")
public class FollowUp extends BaseEntity {
    private UUID patientId;
    private UUID inquiryId;
    private UUID doctorId;
    private UUID createdBy;
    private String title;

    @Convert(converter = EncryptedString.class)
    private String instructions;
    private Instant dueAt;

    @Enumerated(EnumType.STRING)
    private FollowUpStatus status = FollowUpStatus.SCHEDULED;

    @Convert(converter = EncryptedString.class)
    private String patientResponse;
    private Instant respondedAt;
    private boolean needsAttention;
    private Instant reminderSentAt;
    private Instant completedAt;
}
