package com.carevoyage.patient.entity;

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
@Table(name = "journey_events")
public class JourneyEvent extends BaseEntity {
    private UUID patientId;

    @Enumerated(EnumType.STRING)
    private JourneyStage stage;
    private String detail;
    private Instant reachedAt;
}
