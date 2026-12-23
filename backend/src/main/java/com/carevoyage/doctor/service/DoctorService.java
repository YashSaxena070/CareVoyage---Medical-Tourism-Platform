package com.carevoyage.doctor.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.doctor.dto.DoctorDtos.DoctorProfileView;
import com.carevoyage.doctor.dto.DoctorDtos.DoctorRequest;
import com.carevoyage.hospital.entity.ProfileDecision;
import com.carevoyage.hospital.entity.ProfileStatus;

import java.util.UUID;

/** Profile maintenance and approval. hospitalId limits hospital staff to their own doctors and is null for administrators. */
public interface DoctorService {
    PageResponse<DoctorProfileView> search(UUID hospitalId, ProfileStatus status, String q, int page, int size);

    DoctorProfileView profile(UUID hospitalId, UUID doctorId);

    DoctorProfileView create(UUID hospitalId, DoctorRequest request, AuthUser actor);

    DoctorProfileView update(UUID hospitalId, UUID doctorId, DoctorRequest request, AuthUser actor);

    DoctorProfileView submit(UUID hospitalId, UUID doctorId, AuthUser actor);

    DoctorProfileView decide(UUID doctorId, ProfileDecision decision, String reason, AuthUser actor);
}
