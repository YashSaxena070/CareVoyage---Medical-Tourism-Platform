package com.carevoyage.pricing.web;

import com.carevoyage.pricing.dto.PricingDtos.Comparison;
import com.carevoyage.pricing.dto.PricingDtos.CountryView;
import com.carevoyage.pricing.dto.PricingDtos.RateView;
import com.carevoyage.pricing.dto.PricingDtos.VisitorContext;
import com.carevoyage.pricing.service.ComparisonService;
import com.carevoyage.pricing.service.ExchangeRateService;
import com.carevoyage.pricing.service.GeoService;

import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;

@RestController
@RequestMapping("/api/v1/public")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Public catalogue")
public class PublicPricingController {
    private final GeoService geo;
    private final ExchangeRateService rates;
    private final ComparisonService comparisons;

    @GetMapping("/context")
    ResponseEntity<VisitorContext> context(HttpServletRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(geo.detect(request));
    }

    @GetMapping("/countries")
    List<CountryView> countries() {
        return geo.countries();
    }

    @GetMapping("/currencies")
    List<RateView> currencies() {
        return rates.latest();
    }

    @GetMapping("/compare")
    Comparison compare(@RequestParam String treatment, @RequestParam String country, @RequestParam(required = false) String currency,
                       @RequestParam(required = false) String hospital, @RequestParam(defaultValue = "1") int companions) {
        return comparisons.compare(treatment, country, currency, hospital, companions);
    }
}
