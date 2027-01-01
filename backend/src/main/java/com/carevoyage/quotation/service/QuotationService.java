package com.carevoyage.quotation.service;

import com.carevoyage.common.pdf.PdfFile;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.quotation.dto.QuotationDtos.QuotationComparison;
import com.carevoyage.quotation.dto.QuotationDtos.QuotationRequest;
import com.carevoyage.quotation.dto.QuotationDtos.QuotationView;
import com.carevoyage.quotation.entity.QuotationStatus;

import java.time.LocalDate;
import java.util.UUID;

public interface QuotationService {
    QuotationView create(AuthUser me, QuotationRequest request);

    QuotationView update(AuthUser me, UUID id, QuotationRequest request);

    void deleteDraft(AuthUser me, UUID id);

    QuotationView send(AuthUser me, UUID id);

    /** Hospital staff confirm the prices, the treating doctor confirms the clinical content. */
    QuotationView confirm(AuthUser me, UUID id);

    /** A longer or shorter time to decide. The prices of a sent quotation never change. */
    QuotationView changeValidity(AuthUser me, UUID id, LocalDate validUntil);

    QuotationView withdraw(AuthUser me, UUID id, String reason);

    PageResponse<QuotationView> search(AuthUser me, QuotationStatus status, UUID caseId, UUID patientId, int page, int size);

    QuotationView detail(AuthUser user, UUID id);

    QuotationComparison compare(AuthUser me, UUID inquiryId);

    QuotationView accept(AuthUser me, UUID id);

    QuotationView decline(AuthUser me, UUID id, String reason);

    PdfFile pdf(AuthUser user, UUID id);
}
