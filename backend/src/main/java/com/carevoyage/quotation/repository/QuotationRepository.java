package com.carevoyage.quotation.repository;

import com.carevoyage.quotation.entity.Quotation;
import com.carevoyage.quotation.entity.QuotationStatus;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface QuotationRepository extends JpaRepository<Quotation, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select q from Quotation q where q.id = :id")
    Optional<Quotation> findForUpdate(@Param("id") UUID id);

    List<Quotation> findByCaseIdAndStatusIn(UUID caseId, Collection<QuotationStatus> statuses);

    List<Quotation> findByInquiryIdAndStatusInOrderByTotalInr(UUID inquiryId, Collection<QuotationStatus> statuses);

    List<Quotation> findByStatusAndValidUntilBefore(QuotationStatus status, LocalDate date);
}
