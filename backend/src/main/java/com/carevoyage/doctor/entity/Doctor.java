package com.carevoyage.doctor.entity;

import com.carevoyage.common.entity.BaseEntity;
import com.carevoyage.hospital.entity.ProfileStatus;
import com.carevoyage.treatment.entity.Specialty;

import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "doctors")
public class Doctor extends BaseEntity {
    private UUID userId;
    private UUID hospitalId;
    private String slug;
    private String fullName;
    private String headline;
    private String bio;

    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> qualifications = new ArrayList<>();
    private String registrationCouncil;
    private String registrationNumber;
    private int yearsExperience;

    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> languages = new ArrayList<>();
    private BigDecimal consultationFeeInr;
    private int consultationMinutes = 30;

    @Enumerated(EnumType.STRING)
    private ProfileStatus status = ProfileStatus.DRAFT;
    private String statusReason;
    private Instant verifiedAt;
    private UUID verifiedBy;
    private boolean featured;

    @Column(name = "is_demo")
    private boolean demo;

    @ManyToMany
    @JoinTable(name = "doctor_specialties", joinColumns = @JoinColumn(name = "doctor_id"), inverseJoinColumns = @JoinColumn(name = "specialty_id"))
    private Set<Specialty> specialties = new LinkedHashSet<>();
}
