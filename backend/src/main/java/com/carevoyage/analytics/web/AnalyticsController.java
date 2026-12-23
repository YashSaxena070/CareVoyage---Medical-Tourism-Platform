package com.carevoyage.analytics.web;

import com.carevoyage.analytics.dto.AnalyticsDtos.AnalyticsView;
import com.carevoyage.analytics.dto.AnalyticsDtos.WorkDashboard;
import com.carevoyage.analytics.service.AnalyticsService;
import com.carevoyage.analytics.service.WorkDashboardService;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;

import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Dashboards and analytics")
public class AnalyticsController {
    private final AnalyticsService analytics;
    private final WorkDashboardService dashboards;

    @GetMapping("/admin/analytics")
    @PreAuthorize("hasAuthority('analytics.read')")
    AnalyticsView report(@RequestParam(required = false) LocalDate from, @RequestParam(required = false) LocalDate to, @RequestParam(required = false) String country,
                         @RequestParam(required = false) String treatment, @RequestParam(required = false) String hospital) {
        return analytics.report(from, to, country, treatment, hospital);
    }

    @GetMapping("/admin/dashboard")
    @PreAuthorize("hasAuthority('analytics.read')")
    WorkDashboard administration() {
        return dashboards.administration();
    }

    @GetMapping("/agency/dashboard")
    @PreAuthorize("hasAuthority('patient.read')")
    WorkDashboard agency(@Me AuthUser me) {
        return dashboards.agency(me);
    }

    @GetMapping("/hospital/dashboard")
    @PreAuthorize("hasAuthority('inquiry.hospital')")
    WorkDashboard hospital(@Me AuthUser me) {
        return dashboards.hospital(me);
    }

    @GetMapping("/doctor/dashboard")
    @PreAuthorize("hasAuthority('inquiry.clinical')")
    WorkDashboard doctor(@Me AuthUser me) {
        return dashboards.doctor(me);
    }
}
