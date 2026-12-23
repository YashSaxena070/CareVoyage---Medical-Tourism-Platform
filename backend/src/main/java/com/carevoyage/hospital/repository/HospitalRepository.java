package com.carevoyage.hospital.repository;

import com.carevoyage.hospital.entity.Hospital;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface HospitalRepository extends JpaRepository<Hospital, UUID> {
    Optional<Hospital> findBySlug(String slug);

    boolean existsBySlug(String slug);
}
