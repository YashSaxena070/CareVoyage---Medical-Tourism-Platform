package com.carevoyage.pricing.repository;

import com.carevoyage.pricing.entity.TreatmentBenchmark;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface TreatmentBenchmarkRepository extends JpaRepository<TreatmentBenchmark, UUID> {
    Optional<TreatmentBenchmark> findByTreatmentIdAndCountryId(UUID treatmentId, UUID countryId);
}
