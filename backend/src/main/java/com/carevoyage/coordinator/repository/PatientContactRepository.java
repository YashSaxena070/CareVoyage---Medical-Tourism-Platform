package com.carevoyage.coordinator.repository;

import com.carevoyage.coordinator.entity.PatientContact;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface PatientContactRepository extends JpaRepository<PatientContact, UUID> {
}
