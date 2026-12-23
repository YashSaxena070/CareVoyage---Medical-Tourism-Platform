package com.carevoyage.verification.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.verification.dto.VerificationDtos.PatientVerification;
import com.carevoyage.verification.dto.VerificationDtos.ResubmissionRequest;
import com.carevoyage.verification.dto.VerificationDtos.VerificationDetail;
import com.carevoyage.verification.dto.VerificationDtos.VerificationRow;
import com.carevoyage.verification.entity.VerificationStatus;

import java.util.UUID;

public interface VerificationService {
    PatientVerification ofPatient(UUID patientId);

    PatientVerification submit(AuthUser me);

    PageResponse<VerificationRow> queue(VerificationStatus status, String q, int page, int size);

    VerificationDetail detail(AuthUser user, UUID id);

    VerificationDetail start(AuthUser user, UUID id);

    VerificationDetail approve(AuthUser user, UUID id);

    VerificationDetail reject(AuthUser user, UUID id, String reason);

    VerificationDetail requestResubmission(AuthUser user, UUID id, ResubmissionRequest request);
}
