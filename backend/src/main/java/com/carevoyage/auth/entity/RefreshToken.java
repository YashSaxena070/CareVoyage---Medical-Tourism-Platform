package com.carevoyage.auth.entity;

import com.carevoyage.common.entity.BaseEntity;
import com.carevoyage.user.entity.User;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "refresh_tokens")
public class RefreshToken extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;
    private UUID familyId;
    private String tokenHash;
    private Instant expiresAt;
    private Instant rotatedAt;
    private Instant revokedAt;
    private String revokeReason;
    private String userAgent;
    private String ipAddress;
}
