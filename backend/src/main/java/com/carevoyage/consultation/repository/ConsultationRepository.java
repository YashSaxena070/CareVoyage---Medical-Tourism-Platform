package com.carevoyage.consultation.repository;

import com.carevoyage.consultation.entity.Consultation;
import com.carevoyage.consultation.entity.ConsultationStatus;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ConsultationRepository extends JpaRepository<Consultation, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Consultation c where c.id = :id")
    Optional<Consultation> findForUpdate(@Param("id") UUID id);

    List<Consultation> findByCaseIdAndStatusIn(UUID caseId, Collection<ConsultationStatus> statuses);
}
