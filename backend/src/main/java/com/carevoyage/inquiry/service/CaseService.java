package com.carevoyage.inquiry.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.inquiry.dto.InquiryDtos.CaseDetail;
import com.carevoyage.inquiry.dto.InquiryDtos.CaseRow;
import com.carevoyage.inquiry.entity.CaseStatus;
import com.carevoyage.inquiry.entity.InquiryHospital;
import com.carevoyage.inquiry.entity.InquiryStatus;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DocumentView;
import com.carevoyage.medicaldocument.entity.DocumentType;

import java.time.LocalDate;
import java.util.UUID;

/** The inquiry from the hospital's and the doctor's side. */
public interface CaseService {
    /** Limited to the caller's hospital, and for doctors to the cases assigned to them. */
    PageResponse<CaseRow> search(AuthUser me, CaseStatus status, String q, int page, int size);

    CaseDetail detail(AuthUser me, UUID caseId);

    CaseDetail accept(AuthUser me, UUID caseId, UUID doctorId);

    CaseDetail decline(AuthUser me, UUID caseId, String reason);

    CaseDetail admit(AuthUser me, UUID caseId);

    CaseDetail startTreatment(AuthUser me, UUID caseId);

    CaseDetail discharge(AuthUser me, UUID caseId);

    DocumentView addDocument(AuthUser me, UUID caseId, DocumentType type, LocalDate reportDate, String filename, byte[] content);

    /** For other modules: the case, if the caller works on it and the patient's consent is still active. */
    InquiryHospital requireActive(AuthUser me, UUID caseId);

    /** Moves case and inquiry forward together. inquiryStatus may be null. */
    void progress(InquiryHospital inquiryCase, CaseStatus status, InquiryStatus inquiryStatus);
}
