package com.carevoyage.inquiry.entity;

import com.carevoyage.common.entity.BaseEntity;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "inquiry_hospitals")
public class InquiryHospital extends BaseEntity {
    private UUID inquiryId;
    private UUID hospitalId;
    private UUID doctorId;

    @Enumerated(EnumType.STRING)
    private CaseStatus status;
    private UUID proposedBy;
    private UUID forwardedBy;
    private Instant forwardedAt;
    private Instant respondedAt;
    private String declineReason;
    private Instant admittedAt;
    private Instant treatmentStartedAt;
    private Instant dischargedAt;
}
