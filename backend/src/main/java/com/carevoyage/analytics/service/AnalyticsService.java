package com.carevoyage.analytics.service;

import com.carevoyage.analytics.dto.AnalyticsDtos.AnalyticsView;

import java.time.LocalDate;

public interface AnalyticsService {
    /** country is an ISO code, treatment and hospital are slugs. All three may be null. Dates are days in India, both included. */
    AnalyticsView report(LocalDate from, LocalDate to, String country, String treatment, String hospital);
}
