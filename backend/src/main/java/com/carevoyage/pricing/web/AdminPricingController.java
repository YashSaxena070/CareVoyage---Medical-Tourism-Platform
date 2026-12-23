package com.carevoyage.pricing.web;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.pricing.dto.PricingDtos.BenchmarkRequest;
import com.carevoyage.pricing.dto.PricingDtos.BenchmarkView;
import com.carevoyage.pricing.dto.PricingDtos.RateView;
import com.carevoyage.pricing.dto.PricingDtos.TravelCostRequest;
import com.carevoyage.pricing.dto.PricingDtos.TravelCostView;
import com.carevoyage.pricing.entity.Reliability;
import com.carevoyage.pricing.service.BenchmarkService;
import com.carevoyage.pricing.service.ExchangeRateService;
import com.carevoyage.pricing.service.TravelCostService;

import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import java.util.List;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Admin: catalogue")
public class AdminPricingController {
    private final BenchmarkService benchmarks;
    private final TravelCostService travelCosts;
    private final ExchangeRateService rates;
    private final AuditService audit;

    @GetMapping("/benchmarks")
    @PreAuthorize("hasAuthority('treatment.manage')")
    PageResponse<BenchmarkView> list(@RequestParam(required = false) String treatment, @RequestParam(required = false) String country,
                                     @RequestParam(required = false) Reliability reliability, @RequestParam(defaultValue = "0") int page,
                                     @RequestParam(defaultValue = "20") int size) {
        return benchmarks.search(treatment, country, reliability, page, size);
    }

    @PostMapping("/benchmarks")
    @PreAuthorize("hasAuthority('treatment.manage')")
    BenchmarkView save(@Valid @RequestBody BenchmarkRequest request, @Me AuthUser me) {
        return benchmarks.save(request, me);
    }

    @GetMapping("/travel-costs")
    @PreAuthorize("hasAuthority('treatment.manage')")
    List<TravelCostView> travelCosts() {
        return travelCosts.all();
    }

    @PutMapping("/travel-costs/{country}")
    @PreAuthorize("hasAuthority('treatment.manage')")
    TravelCostView saveTravelCosts(@PathVariable String country, @Valid @RequestBody TravelCostRequest request, @Me AuthUser me) {
        return travelCosts.save(country, request, me);
    }

    @PostMapping("/exchange-rates/refresh")
    @PreAuthorize("hasAuthority('settings.manage')")
    List<RateView> refresh(@Me AuthUser me) {
        List<RateView> result = rates.refresh();
        audit.record(me, "EXCHANGE_RATES_REFRESHED", "currency_rate", null, null, "Exchange rates refreshed by hand");
        return result;
    }
}
