package com.carevoyage.patient.entity;

import com.carevoyage.common.entity.BaseEntity;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/** One change of a stage or status. Without updatedBy, the platform moved the journey on its own. */
@Getter
@Setter
@Entity
@Table(name = "journey_history")
public class JourneyHistory extends BaseEntity {
    private UUID journeyId;

    @Enumerated(EnumType.STRING)
    private JourneyStage previousStage;

    @Enumerated(EnumType.STRING)
    private JourneyStage newStage;

    @Enumerated(EnumType.STRING)
    private JourneyStatus journeyStatus;
    private UUID updatedBy;
    private String updateReason;
    private Instant changedAt;
}
