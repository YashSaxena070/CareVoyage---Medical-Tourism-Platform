package com.carevoyage.patient.repository;

import com.carevoyage.patient.entity.PatientProfile;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface PatientProfileRepository extends JpaRepository<PatientProfile, UUID> {
    Optional<PatientProfile> findByUserId(UUID userId);

    @Query("select p from PatientProfile p join fetch p.user join fetch p.country where p.id = :id")
    Optional<PatientProfile> findDetailed(@Param("id") UUID id);
}
