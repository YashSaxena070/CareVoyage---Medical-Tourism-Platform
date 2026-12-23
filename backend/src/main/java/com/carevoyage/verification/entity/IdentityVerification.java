package com.carevoyage.verification.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "identity_verifications")
public class IdentityVerification extends BaseEntity {
    private UUID patientId;

    @Enumerated(EnumType.STRING)
    private VerificationStatus status;
    private Instant submittedAt;
    private UUID reviewerId;
    private Instant reviewedAt;
    private String rejectionReason;
    private String resubmissionInstructions;

    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> missingDocuments = new ArrayList<>();
    private int attempt = 1;
}
