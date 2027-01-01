package com.carevoyage.patient.repository;

import com.carevoyage.patient.entity.PatientJourney;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface PatientJourneyRepository extends JpaRepository<PatientJourney, UUID> {
    Optional<PatientJourney> findByPatientId(UUID patientId);

    /** A payment and a decision of the coordinator can arrive at the same moment. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select j from PatientJourney j where j.patientId = :patientId")
    Optional<PatientJourney> findForUpdate(@Param("patientId") UUID patientId);
}
