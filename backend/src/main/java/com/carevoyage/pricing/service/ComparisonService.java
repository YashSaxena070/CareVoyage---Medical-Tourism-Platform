package com.carevoyage.pricing.service;

import com.carevoyage.pricing.dto.PricingDtos.Comparison;

public interface ComparisonService {
    /** hospitalSlug narrows the India side to the package of one hospital. */
    Comparison compare(String treatmentSlug, String countryCode, String currency, String hospitalSlug, int companions);
}
