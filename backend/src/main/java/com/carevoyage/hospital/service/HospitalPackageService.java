package com.carevoyage.hospital.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.hospital.dto.HospitalDtos.PackageRequest;
import com.carevoyage.hospital.dto.HospitalDtos.PackageView;
import com.carevoyage.hospital.entity.PackageStatus;

import java.util.List;
import java.util.UUID;

public interface HospitalPackageService {
    /** Published packages of verified hospitals, cheapest first. hospitalSlug may be null. */
    List<PackageView> published(UUID treatmentId, String hospitalSlug);

    List<PackageView> publishedByHospital(UUID hospitalId);

    List<PackageView> ofHospital(UUID hospitalId);

    /** For administrators. Both filters may be null. */
    PageResponse<PackageView> search(PackageStatus status, UUID hospitalId, int page, int size);

    /** packageId is null for a new package. Every change needs a new review before it is public again. */
    PackageView save(UUID hospitalId, UUID packageId, PackageRequest request, AuthUser actor);

    void archive(UUID hospitalId, UUID packageId, AuthUser actor);

    PackageView decide(UUID packageId, boolean approve, String reason, AuthUser actor);
}
