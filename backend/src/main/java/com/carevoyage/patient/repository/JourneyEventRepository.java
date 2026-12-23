package com.carevoyage.patient.repository;

import com.carevoyage.patient.entity.JourneyEvent;
import com.carevoyage.patient.entity.JourneyStage;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface JourneyEventRepository extends JpaRepository<JourneyEvent, UUID> {
    List<JourneyEvent> findByPatientIdOrderByReachedAt(UUID patientId);

    boolean existsByPatientIdAndStage(UUID patientId, JourneyStage stage);
}
