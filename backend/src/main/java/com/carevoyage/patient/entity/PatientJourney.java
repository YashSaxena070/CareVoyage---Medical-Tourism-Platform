package com.carevoyage.patient.entity;

import com.carevoyage.common.entity.BaseEntity;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** The case of one patient. The case ID stays the same for every later treatment. */
@Getter
@Setter
@Entity
@Table(name = "patient_journeys")
public class PatientJourney extends BaseEntity {
    private String caseId;
    private UUID patientId;
    /** Follows patient_assignments, which keeps the history. */
    private UUID assignedCoordinatorId;

    @Enumerated(EnumType.STRING)
    private JourneyStage currentStage;

    @Enumerated(EnumType.STRING)
    private JourneyStatus journeyStatus;
    private Instant stageSince;
    private LocalDate expectedArrivalDate;
    private LocalDate expectedDepartureDate;
    private LocalDate completionDate;
}
