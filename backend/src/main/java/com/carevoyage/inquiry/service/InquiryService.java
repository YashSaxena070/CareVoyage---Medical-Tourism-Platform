package com.carevoyage.inquiry.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.inquiry.dto.InquiryDtos.InquiryDetail;
import com.carevoyage.inquiry.dto.InquiryDtos.InquiryRequest;
import com.carevoyage.inquiry.dto.InquiryDtos.InquirySummary;
import com.carevoyage.inquiry.dto.InquiryDtos.MissingDocumentsRequest;
import com.carevoyage.inquiry.dto.InquiryDtos.ProposeHospitalsRequest;
import com.carevoyage.inquiry.entity.InquiryStatus;

import java.util.List;
import java.util.UUID;

/** The inquiry from the patient's and the agency's side. */
public interface InquiryService {
    InquiryDetail create(AuthUser me, InquiryRequest request);

    List<InquirySummary> ofPatient(UUID patientId);

    InquiryDetail detail(AuthUser user, UUID inquiryId);

    InquiryDetail addDocuments(AuthUser me, UUID inquiryId, List<UUID> documentIds);

    /** Gives consent for the listed hospitals and refuses the other proposed ones. */
    InquiryDetail consent(AuthUser me, UUID inquiryId, List<UUID> hospitalIds);

    InquiryDetail cancel(AuthUser me, UUID inquiryId, String reason);

    PageResponse<InquirySummary> search(AuthUser user, InquiryStatus status, String q, UUID patientId, int page, int size);

    InquiryDetail requestDocuments(AuthUser user, UUID inquiryId, MissingDocumentsRequest request);

    InquiryDetail proposeHospitals(AuthUser user, UUID inquiryId, ProposeHospitalsRequest request);

    InquiryDetail forward(AuthUser user, UUID inquiryId);

    InquiryDetail close(AuthUser user, UUID inquiryId, String reason);
}
