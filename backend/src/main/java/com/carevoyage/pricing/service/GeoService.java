package com.carevoyage.pricing.service;

import com.carevoyage.pricing.dto.PricingDtos.CountryView;
import com.carevoyage.pricing.dto.PricingDtos.VisitorContext;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;

public interface GeoService {
    /** Best guess from the request. The visitor can always override it. */
    VisitorContext detect(HttpServletRequest request);

    /** The countries patients can choose. */
    List<CountryView> countries();
}
