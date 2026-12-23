package com.carevoyage.coordinator.entity;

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
@Table(name = "patient_assignments")
public class PatientAssignment extends BaseEntity {
    private UUID patientId;
    private UUID coordinatorId;

    @Enumerated(EnumType.STRING)
    private AssignmentMethod method;
    private UUID assignedBy;
    private Instant assignedAt;
    private String reason;
    private Instant endedAt;
}
