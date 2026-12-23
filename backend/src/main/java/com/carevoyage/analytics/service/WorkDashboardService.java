package com.carevoyage.analytics.service;

import com.carevoyage.analytics.dto.AnalyticsDtos.WorkDashboard;
import com.carevoyage.common.security.AuthUser;

/** The start page of each staff role: a few numbers and what to do next. */
public interface WorkDashboardService {
    WorkDashboard agency(AuthUser me);

    WorkDashboard hospital(AuthUser me);

    WorkDashboard doctor(AuthUser me);

    WorkDashboard administration();
}
