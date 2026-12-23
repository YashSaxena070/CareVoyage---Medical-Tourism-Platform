package com.carevoyage.pricing.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.pricing.dto.PricingDtos.BenchmarkRequest;
import com.carevoyage.pricing.dto.PricingDtos.BenchmarkView;
import com.carevoyage.pricing.entity.Reliability;

import java.util.List;
import java.util.UUID;

public interface BenchmarkService {
    List<BenchmarkView> forTreatment(UUID treatmentId);

    PageResponse<BenchmarkView> search(String treatmentSlug, String countryCode, Reliability reliability, int page, int size);

    BenchmarkView save(BenchmarkRequest request, AuthUser actor);
}
