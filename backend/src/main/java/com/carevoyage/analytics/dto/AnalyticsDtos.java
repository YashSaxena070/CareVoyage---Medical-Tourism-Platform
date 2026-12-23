package com.carevoyage.analytics.dto;

import com.carevoyage.travel.entity.BookingKind;
import com.carevoyage.travel.entity.BookingStatus;

import org.jspecify.annotations.Nullable;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class AnalyticsDtos {
    private AnalyticsDtos() {
    }

    public record AnalyticsTotals(long patients, long newPatients, long inquiries, long pendingVerifications, long completedConsultations, long quotationsSent, long conversions,
                                  @Nullable BigDecimal conversionPercent, BigDecimal revenueInr, BigDecimal agencyFeesInr, BigDecimal hospitalPaymentsInr, BigDecimal outstandingInr,
                                  @Nullable BigDecimal satisfaction, long satisfactionCount, @Nullable BigDecimal averageHoursToConsultation) {
    }

    public record NamedCount(String code, String name, long count) {
    }

    public record HospitalPerformance(String slug, String name, long inquiries, long accepted, long quoted, long selected) {
    }

    public record MonthPoint(LocalDate month, long patients, long inquiries, long conversions, BigDecimal agencyFeesInr) {
    }

    public record CoordinatorLoad(UUID id, String name, boolean available, int activePatients, int maxActivePatients, int openTasks, int overdueTasks) {
    }

    public record TravelCount(BookingKind kind, BookingStatus status, long count) {
    }

    public record AnalyticsView(LocalDate from, LocalDate to, AnalyticsTotals totals, List<NamedCount> patientsByCountry, List<NamedCount> inquiriesByTreatment, List<NamedCount> funnel,
                                List<HospitalPerformance> hospitals, List<MonthPoint> months, List<CoordinatorLoad> coordinators, List<TravelCount> travel) {
    }

    public record Metric(String label, long value, @Nullable String hint, @Nullable String link) {
    }

    /** One thing somebody has to do next. */
    public record WorkItem(String code, String title, @Nullable String detail, @Nullable String link, @Nullable Instant at, boolean urgent) {
    }

    public record WorkDashboard(List<Metric> metrics, List<WorkItem> items) {
    }
}
