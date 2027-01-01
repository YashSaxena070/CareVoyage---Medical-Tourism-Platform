package com.carevoyage.patient.repository;

import com.carevoyage.patient.entity.JourneyHistory;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface JourneyHistoryRepository extends JpaRepository<JourneyHistory, UUID> {
    List<JourneyHistory> findByJourneyIdOrderByChangedAtAscCreatedAtAsc(UUID journeyId);
}
