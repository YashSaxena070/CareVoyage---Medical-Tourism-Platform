package com.carevoyage.treatment.repository;

import com.carevoyage.treatment.entity.Treatment;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface TreatmentRepository extends JpaRepository<Treatment, UUID> {
    Optional<Treatment> findBySlug(String slug);

    Optional<Treatment> findBySlugAndPublishedTrue(String slug);
}
