package com.carevoyage.pricing.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.pricing.dto.PricingDtos.TravelCostRequest;
import com.carevoyage.pricing.dto.PricingDtos.TravelCostView;
import com.carevoyage.pricing.dto.PricingDtos.TravelCosts;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** What the journey costs besides the treatment. The figures are estimates, like the benchmarks. */
public interface TravelCostService {
    /** All countries that patients can come from, also those without figures. */
    List<TravelCostView> all();

    Optional<TravelCosts> forCountry(UUID countryId);

    TravelCostView save(String countryCode, TravelCostRequest request, AuthUser actor);
}
