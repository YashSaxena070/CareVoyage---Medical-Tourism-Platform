package com.carevoyage.analytics.service;

import com.carevoyage.analytics.dto.AnalyticsDtos.AnalyticsTotals;
import com.carevoyage.analytics.dto.AnalyticsDtos.AnalyticsView;
import com.carevoyage.analytics.dto.AnalyticsDtos.CoordinatorLoad;
import com.carevoyage.analytics.dto.AnalyticsDtos.HospitalPerformance;
import com.carevoyage.analytics.dto.AnalyticsDtos.MonthPoint;
import com.carevoyage.analytics.dto.AnalyticsDtos.NamedCount;
import com.carevoyage.analytics.dto.AnalyticsDtos.TravelCount;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.travel.entity.BookingKind;
import com.carevoyage.travel.entity.BookingStatus;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Read only. The one place that may query the tables of every module. */
@Service
@RequiredArgsConstructor
public class AnalyticsServiceImpl implements AnalyticsService {
    private static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");
    /** Every figure uses the same filtered base, so the numbers on one page always belong together. */
    private static final String BASE = """
            WITH inq AS (
                SELECT i.*, t.slug AS treatment_slug, t.name AS treatment_name FROM treatment_inquiries i
                JOIN patient_profiles p ON p.id = i.patient_id JOIN countries c ON c.id = p.country_id JOIN treatments t ON t.id = i.treatment_id
                WHERE (CAST(:country AS text) IS NULL OR c.iso_code = :country) AND (CAST(:treatment AS text) IS NULL OR t.slug = :treatment)
                  AND (CAST(:hospital AS text) IS NULL OR EXISTS (SELECT 1 FROM inquiry_hospitals ih JOIN hospitals h ON h.id = ih.hospital_id WHERE ih.inquiry_id = i.id AND h.slug = :hospital))
            ), pat AS (
                SELECT p.*, c.iso_code, c.name AS country_name FROM patient_profiles p JOIN countries c ON c.id = p.country_id
                WHERE (CAST(:country AS text) IS NULL OR c.iso_code = :country)
                  AND ((CAST(:treatment AS text) IS NULL AND CAST(:hospital AS text) IS NULL) OR p.id IN (SELECT patient_id FROM inq))
            ), quo AS (
                SELECT q.* FROM quotations q JOIN inq ON inq.id = q.inquiry_id JOIN hospitals h ON h.id = q.hospital_id
                WHERE CAST(:hospital AS text) IS NULL OR h.slug = :hospital
            ), con AS (
                SELECT x.* FROM consultations x JOIN inq ON inq.id = x.inquiry_id JOIN hospitals h ON h.id = x.hospital_id
                WHERE CAST(:hospital AS text) IS NULL OR h.slug = :hospital
            ), pay AS (
                SELECT y.*, v.invoice_type FROM payments y JOIN invoices v ON v.id = y.invoice_id LEFT JOIN hospitals h ON h.id = v.hospital_id
                WHERE y.patient_id IN (SELECT id FROM pat) AND y.status IN ('CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED')
                  AND (CAST(:hospital AS text) IS NULL OR v.hospital_id IS NULL OR h.slug = :hospital)
            )
            """;

    private final JdbcClient jdbc;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public AnalyticsView report(LocalDate from, LocalDate to, String country, String treatment, String hospital) {
        LocalDate last = to == null ? LocalDate.now(clock.withZone(INDIA)) : to;
        LocalDate first = from == null ? last.minusMonths(11).withDayOfMonth(1) : from;
        if (first.isAfter(last) || first.isBefore(last.minusYears(5))) {
            throw ApiException.badRequest("INVALID_PERIOD", "Choose a period of at most five years that starts before it ends.");
        }
        Map<String, Object> params = new HashMap<>();
        params.put("country", blankToNull(country));
        params.put("treatment", blankToNull(treatment));
        params.put("hospital", blankToNull(hospital));
        params.put("from", Timestamp.from(first.atStartOfDay(INDIA).toInstant()));
        params.put("until", Timestamp.from(last.plusDays(1).atStartOfDay(INDIA).toInstant()));
        params.put("firstMonth", java.sql.Date.valueOf(first.withDayOfMonth(1)));
        params.put("lastMonth", java.sql.Date.valueOf(last.withDayOfMonth(1)));
        return new AnalyticsView(first, last, totals(params),
                counts(params, "SELECT iso_code AS code, country_name AS name, count(*) AS n FROM pat WHERE created_at >= :from AND created_at < :until GROUP BY 1, 2 ORDER BY 3 DESC, 2 LIMIT 12"),
                counts(params, "SELECT treatment_slug AS code, treatment_name AS name, count(*) AS n FROM inq WHERE created_at >= :from AND created_at < :until GROUP BY 1, 2 ORDER BY 3 DESC, 2 LIMIT 12"),
                funnel(params), hospitals(params), months(params), coordinators(), travel(params));
    }

    private AnalyticsTotals totals(Map<String, Object> params) {
        return query(params, """
                SELECT (SELECT count(*) FROM pat) AS patients,
                    (SELECT count(*) FROM pat WHERE created_at >= :from AND created_at < :until) AS new_patients,
                    (SELECT count(*) FROM inq WHERE created_at >= :from AND created_at < :until) AS inquiries,
                    (SELECT count(*) FROM pat WHERE verification_status IN ('PENDING', 'UNDER_REVIEW')) AS pending,
                    (SELECT count(*) FROM con WHERE status = 'COMPLETED' AND completed_at >= :from AND completed_at < :until) AS consultations,
                    (SELECT count(*) FROM quo WHERE sent_at >= :from AND sent_at < :until) AS sent,
                    (SELECT count(*) FROM quo WHERE status = 'ACCEPTED' AND responded_at >= :from AND responded_at < :until) AS accepted,
                    (SELECT COALESCE(sum(amount_inr - refunded_inr), 0) FROM pay WHERE invoice_type <> 'HOSPITAL' AND paid_at >= :from AND paid_at < :until) AS revenue,
                    (SELECT COALESCE(sum(amount_inr - refunded_inr), 0) FROM pay WHERE invoice_type = 'AGENCY_SERVICE' AND paid_at >= :from AND paid_at < :until) AS fees,
                    (SELECT COALESCE(sum(amount_inr - refunded_inr), 0) FROM pay WHERE invoice_type = 'HOSPITAL' AND paid_at >= :from AND paid_at < :until) AS hospital,
                    (SELECT COALESCE(sum(total_inr - paid_inr), 0) FROM invoices WHERE status IN ('ISSUED', 'PARTIALLY_PAID') AND invoice_type <> 'HOSPITAL' AND patient_id IN (SELECT id FROM pat)) AS outstanding,
                    r.score, r.answers,
                    (SELECT avg(extract(epoch FROM first_consultation_at - created_at)) / 3600 FROM inq WHERE first_consultation_at >= :from AND first_consultation_at < :until) AS hours
                FROM (SELECT avg(rating) AS score, count(*) AS answers FROM reviews WHERE patient_id IN (SELECT id FROM pat) AND created_at >= :from AND created_at < :until) r""", (rs, n) -> {
            long sent = rs.getLong("sent");
            long accepted = rs.getLong("accepted");
            return new AnalyticsTotals(rs.getLong("patients"), rs.getLong("new_patients"), rs.getLong("inquiries"), rs.getLong("pending"), rs.getLong("consultations"), sent, accepted,
                    sent == 0 ? null : BigDecimal.valueOf(100L * accepted).divide(BigDecimal.valueOf(sent), 1, RoundingMode.HALF_UP), rs.getBigDecimal("revenue"), rs.getBigDecimal("fees"),
                    rs.getBigDecimal("hospital"), rs.getBigDecimal("outstanding"), rounded(rs.getBigDecimal("score")), rs.getLong("answers"), rounded(rs.getBigDecimal("hours")));
        }).getFirst();
    }

    private static BigDecimal rounded(BigDecimal value) {
        return value == null ? null : value.setScale(1, RoundingMode.HALF_UP);
    }

    /** How far the inquiries of the period got. Each step contains the ones after it. */
    private List<NamedCount> funnel(Map<String, Object> params) {
        return counts(params, """
                SELECT s.code, s.name, (SELECT count(*) FROM inq i WHERE i.created_at >= :from AND i.created_at < :until AND CASE s.code
                    WHEN 'INQUIRY' THEN true
                    WHEN 'FORWARDED' THEN EXISTS (SELECT 1 FROM inquiry_hospitals ih WHERE ih.inquiry_id = i.id AND ih.forwarded_at IS NOT NULL)
                    WHEN 'CONSULTED' THEN EXISTS (SELECT 1 FROM consultations x WHERE x.inquiry_id = i.id AND x.status = 'COMPLETED')
                    WHEN 'QUOTED' THEN EXISTS (SELECT 1 FROM quotations q WHERE q.inquiry_id = i.id AND q.sent_at IS NOT NULL)
                    WHEN 'ACCEPTED' THEN EXISTS (SELECT 1 FROM quotations q WHERE q.inquiry_id = i.id AND q.status = 'ACCEPTED')
                    ELSE EXISTS (SELECT 1 FROM inquiry_hospitals ih WHERE ih.inquiry_id = i.id AND ih.discharged_at IS NOT NULL) END) AS n
                FROM (VALUES ('INQUIRY', 'Inquiry received', 1), ('FORWARDED', 'Sent to a hospital', 2), ('CONSULTED', 'Consultation held', 3), ('QUOTED', 'Quotation sent', 4),
                    ('ACCEPTED', 'Quotation accepted', 5), ('TREATED', 'Treatment completed', 6)) AS s (code, name, position) ORDER BY s.position""");
    }

    private List<HospitalPerformance> hospitals(Map<String, Object> params) {
        return query(params, """
                SELECT h.slug, h.name, count(*) AS inquiries, count(*) FILTER (WHERE ih.responded_at IS NOT NULL AND ih.status <> 'DECLINED') AS accepted,
                    count(*) FILTER (WHERE EXISTS (SELECT 1 FROM quotations q WHERE q.case_id = ih.id AND q.sent_at IS NOT NULL)) AS quoted,
                    count(*) FILTER (WHERE EXISTS (SELECT 1 FROM quotations q WHERE q.case_id = ih.id AND q.status = 'ACCEPTED')) AS selected
                FROM inquiry_hospitals ih JOIN inq ON inq.id = ih.inquiry_id JOIN hospitals h ON h.id = ih.hospital_id
                WHERE ih.forwarded_at IS NOT NULL AND inq.created_at >= :from AND inq.created_at < :until AND (CAST(:hospital AS text) IS NULL OR h.slug = :hospital)
                GROUP BY 1, 2 ORDER BY 3 DESC, 2 LIMIT 20""", (rs, n) -> new HospitalPerformance(rs.getString("slug"), rs.getString("name"), rs.getLong("inquiries"), rs.getLong("accepted"),
                rs.getLong("quoted"), rs.getLong("selected")));
    }

    private List<MonthPoint> months(Map<String, Object> params) {
        return query(params, """
                , months AS (SELECT m::date AS month FROM generate_series(CAST(:firstMonth AS timestamp), CAST(:lastMonth AS timestamp), interval '1 month') AS m)
                SELECT month, (SELECT count(*) FROM pat WHERE date_trunc('month', created_at AT TIME ZONE 'Asia/Kolkata')::date = month) AS patients,
                    (SELECT count(*) FROM inq WHERE date_trunc('month', created_at AT TIME ZONE 'Asia/Kolkata')::date = month) AS inquiries,
                    (SELECT count(*) FROM quo WHERE status = 'ACCEPTED' AND date_trunc('month', responded_at AT TIME ZONE 'Asia/Kolkata')::date = month) AS accepted,
                    (SELECT COALESCE(sum(amount_inr - refunded_inr), 0) FROM pay WHERE invoice_type = 'AGENCY_SERVICE' AND date_trunc('month', paid_at AT TIME ZONE 'Asia/Kolkata')::date = month) AS fees
                FROM months ORDER BY month""", (rs, n) -> new MonthPoint(Rows.date(rs, "month"), rs.getLong("patients"), rs.getLong("inquiries"), rs.getLong("accepted"), rs.getBigDecimal("fees")));
    }

    private List<CoordinatorLoad> coordinators() {
        return jdbc.sql("""
                        SELECT c.id, u.full_name, c.available, c.max_active_patients, (SELECT count(*) FROM patient_assignments a WHERE a.coordinator_id = c.id AND a.ended_at IS NULL) AS active,
                            (SELECT count(*) FROM tasks t WHERE t.assignee_id = u.id AND t.status IN ('OPEN', 'IN_PROGRESS')) AS open,
                            (SELECT count(*) FROM tasks t WHERE t.assignee_id = u.id AND t.status IN ('OPEN', 'IN_PROGRESS') AND t.due_at < now()) AS overdue
                        FROM coordinators c JOIN users u ON u.id = c.user_id WHERE u.status = 'ACTIVE' ORDER BY active DESC, u.full_name""")
                .query((rs, n) -> new CoordinatorLoad(Rows.uuid(rs, "id"), rs.getString("full_name"), rs.getBoolean("available"), rs.getInt("active"), rs.getInt("max_active_patients"), rs.getInt("open"),
                        rs.getInt("overdue"))).list();
    }

    private List<TravelCount> travel(Map<String, Object> params) {
        return query(params, """
                SELECT kind, status, count(*) AS n FROM (
                    SELECT 'SERVICE' AS kind, status, patient_id FROM travel_bookings UNION ALL SELECT 'TRANSPORT', status, patient_id FROM transport_bookings
                    UNION ALL SELECT 'STAY', status, patient_id FROM accommodation_bookings) b
                WHERE patient_id IN (SELECT id FROM pat) GROUP BY 1, 2 ORDER BY 1, 2""", (rs, n) -> new TravelCount(Rows.enumeration(rs, "kind", BookingKind.class),
                Rows.enumeration(rs, "status", BookingStatus.class), rs.getLong("n")));
    }

    private List<NamedCount> counts(Map<String, Object> params, String sql) {
        return query(params, sql, (rs, n) -> new NamedCount(rs.getString("code"), rs.getString("name"), rs.getLong("n")));
    }

    private <T> List<T> query(Map<String, Object> params, String sql, RowMapper<T> mapper) {
        return jdbc.sql(BASE + sql).params(params).query(mapper).list();
    }

    private static String blankToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }
}
