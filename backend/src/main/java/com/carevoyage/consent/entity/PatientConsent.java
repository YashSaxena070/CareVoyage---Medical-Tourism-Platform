package com.carevoyage.consent.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "patient_consents")
public class PatientConsent extends BaseEntity {
    private UUID patientId;

    @Enumerated(EnumType.STRING)
    private ConsentType consentType;
    private UUID hospitalId;
    private UUID inquiryId;
    private String policyVersion;
    private String statement;
    private Instant grantedAt;
    private Instant revokedAt;
    private String ipAddress;
    private String userAgent;
}
