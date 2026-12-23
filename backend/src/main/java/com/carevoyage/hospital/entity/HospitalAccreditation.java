package com.carevoyage.hospital.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "hospital_accreditations")
public class HospitalAccreditation extends BaseEntity {
    private UUID hospitalId;
    private String body;
    private String certificateNumber;
    private LocalDate validFrom;
    private LocalDate validUntil;

    @Enumerated(EnumType.STRING)
    private AccreditationStatus status = AccreditationStatus.SUBMITTED;
    private UUID verifiedBy;
    private Instant verifiedAt;
}
