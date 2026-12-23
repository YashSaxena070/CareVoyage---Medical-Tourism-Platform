package com.carevoyage.auth.entity;

import com.carevoyage.common.entity.BaseEntity;
import com.carevoyage.user.entity.User;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

@Getter
@Setter
@Entity
@Table(name = "one_time_codes")
public class OneTimeCode extends BaseEntity {
    public enum Purpose {
        VERIFY_EMAIL, RESET_PASSWORD
    }

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Enumerated(EnumType.STRING)
    private Purpose purpose;
    private String codeHash;
    private Instant expiresAt;
    private Instant consumedAt;
    private int attempts;
}
