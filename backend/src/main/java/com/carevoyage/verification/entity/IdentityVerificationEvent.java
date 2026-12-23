package com.carevoyage.verification.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "identity_verification_events")
public class IdentityVerificationEvent extends BaseEntity {
    private UUID verificationId;

    @Enumerated(EnumType.STRING)
    private VerificationStatus fromStatus;

    @Enumerated(EnumType.STRING)
    private VerificationStatus toStatus;
    private String note;
    private UUID actorUserId;
}
