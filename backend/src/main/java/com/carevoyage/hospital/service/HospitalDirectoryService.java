package com.carevoyage.hospital.service;

import com.carevoyage.common.web.PageResponse;
import com.carevoyage.hospital.dto.HospitalDtos.HospitalCard;
import com.carevoyage.hospital.dto.HospitalDtos.HospitalDetail;

import java.util.List;
import java.util.UUID;

/** Public view: verified hospitals only. */
public interface HospitalDirectoryService {
    PageResponse<HospitalCard> search(String q, String city, String specialty, String treatment, Boolean featured, int page, int size);

    HospitalDetail detail(String slug);

    List<String> cities();

    /** Photos are marketing material and may be public once the hospital is approved. The storage itself stays private. */
    Photo photo(UUID id);
}
