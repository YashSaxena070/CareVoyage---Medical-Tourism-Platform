package com.carevoyage.hospital.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.hospital.dto.HospitalDtos.AccreditationRequest;
import com.carevoyage.hospital.dto.HospitalDtos.AccreditationView;
import com.carevoyage.hospital.dto.HospitalDtos.HospitalProfileView;
import com.carevoyage.hospital.dto.HospitalDtos.HospitalRequest;
import com.carevoyage.hospital.dto.HospitalDtos.ImageView;
import com.carevoyage.hospital.entity.AccreditationStatus;
import com.carevoyage.hospital.entity.ProfileDecision;
import com.carevoyage.hospital.entity.ProfileStatus;

import java.util.List;
import java.util.UUID;

/** Profile maintenance and approval. */
public interface HospitalService {
    HospitalProfileView profile(UUID hospitalId);

    PageResponse<HospitalProfileView> search(ProfileStatus status, String q, int page, int size);

    HospitalProfileView create(HospitalRequest request, AuthUser actor);

    HospitalProfileView update(UUID hospitalId, HospitalRequest request, AuthUser actor);

    HospitalProfileView submit(UUID hospitalId, AuthUser actor);

    HospitalProfileView decide(UUID hospitalId, ProfileDecision decision, String reason, AuthUser actor);

    /** hospitalId or status may be null. */
    List<AccreditationView> accreditations(UUID hospitalId, AccreditationStatus status);

    AccreditationView addAccreditation(UUID hospitalId, AccreditationRequest request, AuthUser actor);

    void removeAccreditation(UUID hospitalId, UUID accreditationId, AuthUser actor);

    AccreditationView decideAccreditation(UUID accreditationId, boolean verified, AuthUser actor);

    ImageView addImage(UUID hospitalId, String filename, byte[] content, String caption, AuthUser actor);

    void removeImage(UUID hospitalId, UUID imageId, AuthUser actor);

    /** A photo of the own hospital, also while its profile is not public. Administrators can see every photo. */
    Photo photo(UUID imageId, AuthUser me);
}
