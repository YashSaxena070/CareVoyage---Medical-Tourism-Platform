package com.carevoyage.coordinator.repository;

import com.carevoyage.coordinator.entity.PatientAssignment;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface PatientAssignmentRepository extends JpaRepository<PatientAssignment, UUID> {
    Optional<PatientAssignment> findByPatientIdAndEndedAtIsNull(UUID patientId);
}
