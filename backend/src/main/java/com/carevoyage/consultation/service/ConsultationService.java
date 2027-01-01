package com.carevoyage.consultation.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.consultation.dto.ConsultationDtos.AssessmentRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.ConsultationView;
import com.carevoyage.consultation.dto.ConsultationDtos.JoinLink;
import com.carevoyage.consultation.dto.ConsultationDtos.ProposeConsultationRequest;
import com.carevoyage.consultation.entity.ConsultationStatus;

import java.util.List;
import java.util.UUID;

public interface ConsultationService {
    ConsultationView propose(AuthUser me, UUID caseId, ProposeConsultationRequest request);

    List<ConsultationView> ofPatient(AuthUser viewer, UUID patientId);

    /** Limited to the caller's hospital, doctor or assigned patients. */
    PageResponse<ConsultationView> search(AuthUser me, ConsultationStatus status, UUID caseId, boolean upcoming, int page, int size);

    ConsultationView selectSlot(AuthUser me, UUID id, UUID slotId);

    ConsultationView requestOtherTimes(AuthUser me, UUID id, String message);

    /** The doctor or the hospital moves a booked consultation to another free time of the same doctor. */
    ConsultationView reschedule(AuthUser me, UUID id, UUID slotId, String reason);

    ConsultationView cancel(AuthUser me, UUID id, String reason);

    JoinLink join(AuthUser me, UUID id);

    ConsultationView start(AuthUser me, UUID id);

    ConsultationView complete(AuthUser me, UUID id);

    ConsultationView noShow(AuthUser me, UUID id);

    ConsultationView assess(AuthUser me, UUID id, AssessmentRequest request);
}
