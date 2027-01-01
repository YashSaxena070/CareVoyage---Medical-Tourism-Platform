package com.carevoyage.medicaldocument.repository;

import com.carevoyage.medicaldocument.entity.MedicalDocument;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MedicalDocumentRepository extends JpaRepository<MedicalDocument, UUID> {
    Optional<MedicalDocument> findByIdAndDeletedAtIsNull(UUID id);

    boolean existsByPatientIdAndSha256AndDeletedAtIsNull(UUID patientId, String sha256);

    int countByPatientIdAndDeletedAtIsNull(UUID patientId);

    boolean existsByReplacesId(UUID replacesId);

    @Query("select d from MedicalDocument d where d.purgedAt is null and (d.retentionUntil < :now or d.deletedAt < :deletedBefore)")
    List<MedicalDocument> findPurgeable(@Param("now") Instant now, @Param("deletedBefore") Instant deletedBefore, Pageable page);
}
