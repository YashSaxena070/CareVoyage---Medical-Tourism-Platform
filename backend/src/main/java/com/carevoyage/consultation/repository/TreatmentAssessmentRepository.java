package com.carevoyage.consultation.repository;

import com.carevoyage.consultation.entity.TreatmentAssessment;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TreatmentAssessmentRepository extends JpaRepository<TreatmentAssessment, UUID> {
    Optional<TreatmentAssessment> findByConsultationId(UUID consultationId);

    List<TreatmentAssessment> findByConsultationIdIn(Collection<UUID> consultationIds);

    @Query("select a from TreatmentAssessment a, Consultation c where c.id = a.consultationId and c.caseId = :caseId order by a.issuedAt desc")
    List<TreatmentAssessment> findByCase(@Param("caseId") UUID caseId);
}
