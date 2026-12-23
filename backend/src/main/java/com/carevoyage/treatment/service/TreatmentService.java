package com.carevoyage.treatment.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.treatment.dto.TreatmentDtos.SpecialtyView;
import com.carevoyage.treatment.dto.TreatmentDtos.TreatmentCard;
import com.carevoyage.treatment.dto.TreatmentDtos.TreatmentDetail;
import com.carevoyage.treatment.dto.TreatmentDtos.TreatmentRequest;

import java.util.List;
import java.util.UUID;

public interface TreatmentService {
    List<SpecialtyView> specialties();

    PageResponse<TreatmentCard> search(String q, String specialty, Boolean popular, boolean includeUnpublished, int page, int size);

    TreatmentDetail detail(String slug, boolean includeUnpublished);

    TreatmentDetail create(TreatmentRequest request, AuthUser actor);

    TreatmentDetail update(UUID id, TreatmentRequest request, AuthUser actor);
}
