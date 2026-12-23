package com.carevoyage.inquiry.repository;

import com.carevoyage.inquiry.entity.TreatmentInquiry;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;

public interface TreatmentInquiryRepository extends JpaRepository<TreatmentInquiry, UUID> {
    /** Serializes decisions on one inquiry, for example two quotations accepted at the same moment. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from TreatmentInquiry i where i.id = :id")
    Optional<TreatmentInquiry> findForUpdate(@Param("id") UUID id);

    @Query("select count(i) from TreatmentInquiry i where i.patientId = :patientId and i.status not in (com.carevoyage.inquiry.entity.InquiryStatus.COMPLETED, com.carevoyage.inquiry.entity.InquiryStatus.CLOSED, com.carevoyage.inquiry.entity.InquiryStatus.CANCELLED)")
    long countOpen(@Param("patientId") UUID patientId);
}
