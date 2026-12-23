package com.carevoyage.auth.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "mfa_recovery_codes")
public class MfaRecoveryCode extends BaseEntity {
    private UUID userId;
    private String codeHash;
    private Instant usedAt;
}
