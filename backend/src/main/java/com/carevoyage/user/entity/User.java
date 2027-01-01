package com.carevoyage.user.entity;

import com.carevoyage.common.crypto.EncryptedString;
import com.carevoyage.common.entity.BaseEntity;
import com.carevoyage.common.util.Zones;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Getter
@Setter
@Entity
@Table(name = "users")
public class User extends BaseEntity {
    private String email;
    private String passwordHash;
    private String fullName;
    private String phone;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "role_id")
    private Role role;

    @Enumerated(EnumType.STRING)
    private UserStatus status = UserStatus.PENDING_EMAIL;
    private Instant emailVerifiedAt;
    private String preferredLanguage = "en";
    private String timeZone = "UTC";
    private boolean mfaEnabled;

    @Convert(converter = EncryptedString.class)
    private String mfaSecret;
    private int failedLoginAttempts;
    private Instant lockedUntil;
    private Instant lastLoginAt;
    private Instant passwordChangedAt = Instant.now();
    private boolean whatsappOptIn;

    /** Topics this person does not want by email. */
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> emailOff = new ArrayList<>();

    @Column(name = "is_demo")
    private boolean demo;

    public ZoneId zone() {
        return Zones.parse(timeZone);
    }

    public Locale locale() {
        return Locale.forLanguageTag(preferredLanguage);
    }
}
