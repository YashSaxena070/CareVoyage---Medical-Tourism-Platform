package com.carevoyage.doctor.service;

import com.carevoyage.common.web.PageResponse;
import com.carevoyage.doctor.dto.DoctorDtos.DoctorCard;
import com.carevoyage.doctor.dto.DoctorDtos.DoctorDetail;

/** Public view: verified doctors of verified hospitals only. */
public interface DoctorDirectoryService {
    PageResponse<DoctorCard> search(String q, String specialty, String hospitalSlug, String city, String language, Boolean featured, int page, int size);

    DoctorDetail detail(String slug);
}
