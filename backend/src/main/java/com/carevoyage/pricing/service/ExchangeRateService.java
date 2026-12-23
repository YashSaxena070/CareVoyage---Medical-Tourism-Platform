package com.carevoyage.pricing.service;

import com.carevoyage.pricing.dto.PricingDtos.RateView;

import java.math.BigDecimal;
import java.util.List;

public interface ExchangeRateService {
    List<RateView> latest();

    RateView latest(String currency);

    BigDecimal fromInr(BigDecimal inr, RateView rate);

    BigDecimal toInr(BigDecimal amount, String currency);

    /** Fetches new rates now. Returns the rates that are active afterwards. */
    List<RateView> refresh();
}
