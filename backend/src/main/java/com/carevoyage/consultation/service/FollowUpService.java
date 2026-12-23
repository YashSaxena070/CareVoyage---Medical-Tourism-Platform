package com.carevoyage.consultation.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.consultation.dto.ConsultationDtos.FollowUpAnswer;
import com.carevoyage.consultation.dto.ConsultationDtos.FollowUpRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.FollowUpView;
import com.carevoyage.consultation.entity.FollowUpStatus;

import java.util.List;
import java.util.UUID;

public interface FollowUpService {
    List<FollowUpView> ofPatient(UUID patientId);

    /** Doctors see their own, coordinators those of assigned patients. */
    PageResponse<FollowUpView> search(AuthUser me, FollowUpStatus status, Boolean needsAttention, int page, int size);

    FollowUpView createForCase(AuthUser me, UUID caseId, FollowUpRequest request);

    FollowUpView createForPatient(AuthUser me, UUID patientId, FollowUpRequest request);

    FollowUpView respond(AuthUser me, UUID id, FollowUpAnswer answer);

    FollowUpView complete(AuthUser me, UUID id);
}
