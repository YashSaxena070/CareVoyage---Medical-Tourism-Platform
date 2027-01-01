package com.carevoyage.analytics.service;

import com.carevoyage.analytics.dto.AnalyticsDtos.Metric;
import com.carevoyage.analytics.dto.AnalyticsDtos.WorkDashboard;
import com.carevoyage.analytics.dto.AnalyticsDtos.WorkItem;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.patient.service.JourneyService;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class WorkDashboardServiceImpl implements WorkDashboardService {
    /** What a new installation still needs. The website works without it, but shows less. */
    private static final String SET_UP = """
            UNION ALL SELECT 'SET_UP', 'Replace the contact details of the agency', 'The website and the invoices still show examples', '/admin/settings', NULL, true
                WHERE EXISTS (SELECT 1 FROM system_settings WHERE setting_key LIKE 'agency.%' AND (value LIKE '%.example' OR value LIKE '%before launch' OR value = '+91 00000 00000'))
                AND NOT EXISTS (SELECT 1 FROM hospitals WHERE is_demo)
            UNION ALL SELECT 'SET_UP', 'Publish the first treatment', 'Without treatments the website has nothing to compare', '/admin/treatments', NULL, false
                WHERE NOT EXISTS (SELECT 1 FROM treatments WHERE published)
            UNION ALL SELECT 'SET_UP', 'Enter the price in India', count(*) || CASE count(*) WHEN 1 THEN ' published treatment has' ELSE ' published treatments have' END || ' none, so the website cannot compare', '/admin/benchmarks', NULL, true
                FROM treatments t WHERE t.published AND NOT EXISTS (SELECT 1 FROM treatment_benchmarks b JOIN countries c ON c.id = b.country_id WHERE b.treatment_id = t.id AND c.iso_code = 'IN') HAVING count(*) > 0
            UNION ALL SELECT 'SET_UP', 'Enter the travel costs', 'Missing for ' || string_agg(c.name, ', ' ORDER BY c.sort_order), '/admin/benchmarks?tab=travel', NULL, false
                FROM countries c WHERE c.active AND c.source_market AND NOT EXISTS (SELECT 1 FROM travel_cost_estimates e WHERE e.country_id = c.id) HAVING count(*) > 0
            UNION ALL SELECT 'SET_UP', 'Add the first hospital', 'It appears on the website after your approval', '/admin/hospitals/new', NULL, false WHERE NOT EXISTS (SELECT 1 FROM hospitals)
            UNION ALL SELECT 'SET_UP', 'Invite the first coordinator', 'Every patient gets one after the identity check', '/admin/users/new?role=AGENCY_COORDINATOR', NULL, false WHERE NOT EXISTS (SELECT 1 FROM coordinators)
            """;

    private final JdbcClient jdbc;

    @Override
    public WorkDashboard agency(AuthUser me) {
        Map<String, Object> p = new HashMap<>();
        p.put("me", me.coordinatorId());
        p.put("user", me.id());
        p.put("admin", me.isAdmin());
        String patients = me.isAdmin() ? "SELECT id FROM patient_profiles" : "SELECT patient_id FROM patient_assignments WHERE ended_at IS NULL AND coordinator_id = :me";
        List<Metric> metrics = List.of(
                metric(p, "Patients in care", "Assigned to " + (me.isAdmin() ? "all coordinators" : "you"), "/coordinator/patients",
                        "SELECT count(*) FROM patient_assignments WHERE ended_at IS NULL AND patient_id IN (" + patients + ")"),
                metric(p, "Identity checks", "Waiting for a review", "/coordinator/verifications", "SELECT count(*) FROM identity_verifications WHERE status IN ('PENDING', 'UNDER_REVIEW')"),
                metric(p, "Open inquiries", "Not finished yet", "/coordinator/inquiries",
                        "SELECT count(*) FROM treatment_inquiries WHERE status NOT IN ('COMPLETED', 'CLOSED', 'CANCELLED') AND patient_id IN (" + patients + ")"),
                metric(p, "Consultations", "In the next 7 days", "/coordinator/consultations",
                        "SELECT count(*) FROM consultations WHERE status = 'SCHEDULED' AND scheduled_start BETWEEN now() AND now() + interval '7 days' AND patient_id IN (" + patients + ")"),
                metric(p, "Overdue tasks", "Assigned to you", "/coordinator/tasks", "SELECT count(*) FROM tasks WHERE status IN ('OPEN', 'IN_PROGRESS') AND due_at < now() AND assignee_id = :user"),
                metric(p, "Unpaid invoices", "Issued and still open", "/coordinator/invoices",
                        "SELECT count(*) FROM invoices WHERE status IN ('ISSUED', 'PARTIALLY_PAID') AND patient_id IN (" + patients + ")"));
        String items = """
                WITH mine AS (%s), names AS (SELECT p.id, u.full_name FROM patient_profiles p JOIN users u ON u.id = p.user_id)
                SELECT 'VERIFICATION' AS code, 'Check identity documents' AS title, n.full_name AS detail, '/coordinator/verifications/' || v.id AS link, v.submitted_at AS at,
                       v.submitted_at < now() - interval '2 days' AS urgent
                FROM identity_verifications v JOIN names n ON n.id = v.patient_id WHERE v.status IN ('PENDING', 'UNDER_REVIEW')
                  AND (v.patient_id IN (SELECT * FROM mine) OR NOT EXISTS (SELECT 1 FROM patient_assignments a WHERE a.patient_id = v.patient_id AND a.ended_at IS NULL))
                UNION ALL
                SELECT 'DOCUMENT', 'Check new documents', n.full_name || ', ' || count(*) || CASE count(*) WHEN 1 THEN ' document' ELSE ' documents' END, '/coordinator/patients/' || d.patient_id || '?tab=documents',
                       min(d.created_at), min(d.created_at) < now() - interval '2 days'
                FROM medical_documents d JOIN names n ON n.id = d.patient_id WHERE d.review_status = 'PENDING' AND d.category <> 'IDENTITY' AND d.deleted_at IS NULL AND d.patient_id IN (SELECT * FROM mine)
                GROUP BY n.full_name, d.patient_id
                UNION ALL
                SELECT 'JOURNEY', 'Move a journey on that takes longer than planned', n.full_name || ', ' || lower(replace(j.current_stage, '_', ' ')), '/coordinator/patients/' || j.patient_id, j.stage_since, false
                FROM patient_journeys j JOIN names n ON n.id = j.patient_id WHERE %s AND j.patient_id IN (SELECT * FROM mine)
                UNION ALL
                SELECT 'INQUIRY', CASE i.status WHEN 'SUBMITTED' THEN 'Check a new inquiry' ELSE 'Forward an inquiry to the hospitals' END, n.full_name || ', ' || t.name,
                       '/coordinator/inquiries/' || i.id, i.updated_at, i.updated_at < now() - interval '2 days'
                FROM treatment_inquiries i JOIN names n ON n.id = i.patient_id JOIN treatments t ON t.id = i.treatment_id
                WHERE i.status IN ('SUBMITTED', 'READY_TO_FORWARD') AND i.patient_id IN (SELECT * FROM mine)
                UNION ALL
                SELECT 'TRAVEL', 'Arrange a travel request', n.full_name || ', ' || b.what, '/coordinator/patients/' || b.patient_id || '?tab=travel', b.created_at, b.created_at < now() - interval '1 day'
                FROM (SELECT patient_id, title AS what, created_at FROM travel_bookings WHERE status = 'REQUESTED' AND requested_by_patient AND partner_id IS NULL
                      UNION ALL SELECT patient_id, lower(replace(transport_type, '_', ' ')), created_at FROM transport_bookings WHERE status = 'REQUESTED' AND requested_by_patient AND partner_id IS NULL
                      UNION ALL SELECT patient_id, 'accommodation', created_at FROM accommodation_bookings WHERE status = 'REQUESTED' AND requested_by_patient AND partner_id IS NULL) b
                JOIN names n ON n.id = b.patient_id WHERE b.patient_id IN (SELECT * FROM mine)
                UNION ALL
                SELECT 'TASK', t.title, COALESCE(n.full_name, 'General') || COALESCE(', escalated: ' || t.escalation_reason, ''), '/coordinator/tasks', COALESCE(t.due_at, t.escalated_at), t.due_at < now() OR t.priority IN ('HIGH', 'URGENT')
                FROM tasks t LEFT JOIN names n ON n.id = t.patient_id WHERE t.status IN ('OPEN', 'IN_PROGRESS') AND (t.assignee_id = :user AND t.due_at < now() + interval '1 day' OR :admin AND t.escalated_at IS NOT NULL)
                UNION ALL
                SELECT 'MESSAGE', 'Answer a message', n.full_name, '/coordinator/messages?patient=' || c.patient_id, min(m.created_at), min(m.created_at) < now() - interval '1 day'
                FROM messages m JOIN conversations c ON c.id = m.conversation_id JOIN names n ON n.id = c.patient_id
                WHERE m.from_patient AND m.read_at IS NULL AND c.patient_id IN (SELECT * FROM mine) GROUP BY n.full_name, c.patient_id
                UNION ALL
                SELECT 'FOLLOW_UP', 'A patient needs attention after treatment', n.full_name || ', ' || f.title, '/coordinator/follow-ups', f.responded_at, true
                FROM follow_ups f JOIN names n ON n.id = f.patient_id WHERE f.needs_attention AND f.status = 'RESPONDED' AND f.patient_id IN (SELECT * FROM mine)
                UNION ALL
                SELECT 'INVOICE', CASE i.status WHEN 'DRAFT' THEN 'Check and issue an invoice' ELSE 'Follow up an overdue invoice' END, n.full_name || ', ' || i.invoice_number,
                       '/coordinator/invoices?patient=' || i.patient_id, i.due_date::timestamptz, i.status <> 'DRAFT'
                FROM invoices i JOIN names n ON n.id = i.patient_id
                WHERE (i.status = 'DRAFT' OR i.status IN ('ISSUED', 'PARTIALLY_PAID') AND i.due_date < CURRENT_DATE) AND i.patient_id IN (SELECT * FROM mine)
                UNION ALL
                SELECT 'LEAD', 'Contact a website enquiry', l.full_name, '/coordinator/leads', l.created_at, l.created_at < now() - interval '1 day' FROM leads l WHERE l.status = 'NEW'
                """.formatted(patients, JourneyService.LATE);
        return new WorkDashboard(metrics, items(p, items));
    }

    @Override
    public WorkDashboard hospital(AuthUser me) {
        Map<String, Object> p = Map.of("hospital", me.hospitalId());
        List<Metric> metrics = List.of(
                metric(p, "New cases", "Waiting for your answer", "/hospital/cases?status=FORWARDED", "SELECT count(*) FROM inquiry_hospitals WHERE hospital_id = :hospital AND status = 'FORWARDED'"),
                metric(p, "Active cases", "In review or treatment", "/hospital/cases",
                        "SELECT count(*) FROM inquiry_hospitals WHERE hospital_id = :hospital AND status IN ('ACCEPTED', 'CONSULTATION_PROPOSED', 'CONSULTATION_SCHEDULED', 'CONSULTED', 'QUOTED', 'SELECTED', 'ADMITTED')"),
                metric(p, "Consultations", "Scheduled", "/hospital/consultations", "SELECT count(*) FROM consultations WHERE hospital_id = :hospital AND status = 'SCHEDULED' AND scheduled_end > now()"),
                metric(p, "Quotations", "Waiting for the patient", "/hospital/quotations",
                        "SELECT count(*) FROM quotations WHERE hospital_id = :hospital AND status = 'SENT' AND valid_until >= CURRENT_DATE"),
                metric(p, "Accepted", "Quotations accepted this year", "/hospital/quotations",
                        "SELECT count(*) FROM quotations WHERE hospital_id = :hospital AND status = 'ACCEPTED' AND responded_at >= date_trunc('year', now())"));
        return new WorkDashboard(metrics, items(p, """
                WITH cases AS (
                    SELECT ih.*, u.full_name || ', ' || t.name AS who FROM inquiry_hospitals ih JOIN treatment_inquiries i ON i.id = ih.inquiry_id JOIN treatments t ON t.id = i.treatment_id
                    JOIN patient_profiles pp ON pp.id = i.patient_id JOIN users u ON u.id = pp.user_id WHERE ih.hospital_id = :hospital)
                SELECT 'CASE' AS code, 'Review a new case' AS title, who AS detail, '/hospital/cases/' || id AS link, forwarded_at AS at, forwarded_at < now() - interval '2 days' AS urgent
                FROM cases WHERE status = 'FORWARDED'
                UNION ALL
                SELECT 'QUOTATION', CASE WHEN EXISTS (SELECT 1 FROM quotations q WHERE q.case_id = c.id AND q.status IN ('DECLINED', 'EXPIRED')) THEN 'Send a revised quotation' ELSE 'Prepare the quotation' END, c.who, '/hospital/cases/' || c.id, a.issued_at, a.issued_at < now() - interval '2 days'
                FROM cases c JOIN consultations x ON x.case_id = c.id JOIN treatment_assessments a ON a.consultation_id = x.id
                WHERE c.status = 'CONSULTED' AND a.outcome = 'SUITABLE' AND NOT EXISTS (SELECT 1 FROM quotations q WHERE q.case_id = c.id AND q.status IN ('SENT', 'ACCEPTED'))
                UNION ALL
                SELECT 'CONFIRM', 'Confirm a quotation for the hospital', c.who || ', ' || q.reference, '/hospital/quotations/' || q.id, q.sent_at, q.sent_at < now() - interval '2 days'
                FROM quotations q JOIN cases c ON c.id = q.case_id WHERE q.status = 'SENT' AND q.hospital_confirmed_at IS NULL
                UNION ALL
                SELECT 'ADMISSION', 'Record the admission', who, '/hospital/cases/' || id, updated_at, false FROM cases WHERE status = 'SELECTED'
                UNION ALL
                SELECT 'DISCHARGE', 'Add the discharge summary when treatment ends', who, '/hospital/cases/' || id, admitted_at, false FROM cases WHERE status = 'ADMITTED'
                """));
    }

    @Override
    public WorkDashboard doctor(AuthUser me) {
        Map<String, Object> p = Map.of("doctor", me.doctorId());
        List<Metric> metrics = List.of(
                metric(p, "Consultations", "Coming up", "/doctor/consultations", "SELECT count(*) FROM consultations WHERE doctor_id = :doctor AND status = 'SCHEDULED' AND scheduled_end > now()"),
                metric(p, "My cases", "Assigned to you", "/doctor/cases",
                        "SELECT count(*) FROM inquiry_hospitals WHERE doctor_id = :doctor AND status IN ('ACCEPTED', 'CONSULTATION_PROPOSED', 'CONSULTATION_SCHEDULED', 'CONSULTED', 'QUOTED', 'SELECTED', 'ADMITTED')"),
                metric(p, "Quotations", "Need your confirmation", "/doctor/quotations",
                        "SELECT count(*) FROM quotations WHERE doctor_id = :doctor AND status = 'SENT' AND doctor_confirmed_at IS NULL"),
                metric(p, "Free times", "Next 14 days", "/doctor/availability",
                        "SELECT count(*) FROM consultation_slots WHERE doctor_id = :doctor AND status = 'AVAILABLE' AND starts_at BETWEEN now() AND now() + interval '14 days'"),
                metric(p, "Follow-ups", "Patient needs attention", "/doctor/follow-ups", "SELECT count(*) FROM follow_ups WHERE doctor_id = :doctor AND needs_attention AND status = 'RESPONDED'"));
        return new WorkDashboard(metrics, items(p, """
                WITH who AS (
                    SELECT ih.id, ih.status, ih.doctor_id, ih.responded_at, u.full_name || ', ' || t.name AS name FROM inquiry_hospitals ih JOIN treatment_inquiries i ON i.id = ih.inquiry_id
                    JOIN treatments t ON t.id = i.treatment_id JOIN patient_profiles pp ON pp.id = i.patient_id JOIN users u ON u.id = pp.user_id WHERE ih.doctor_id = :doctor)
                SELECT 'CASE' AS code, 'Read the case and offer consultation times' AS title, name AS detail, '/doctor/cases/' || id AS link, responded_at AS at, responded_at < now() - interval '2 days' AS urgent
                FROM who WHERE status = 'ACCEPTED'
                UNION ALL
                SELECT 'CONSULTATION', CASE WHEN x.scheduled_end < now() THEN 'Write the assessment' ELSE 'Video consultation' END, w.name, '/doctor/consultations', x.scheduled_start, x.scheduled_start < now() + interval '1 hour'
                FROM consultations x JOIN who w ON w.id = x.case_id WHERE x.doctor_id = :doctor AND x.status IN ('SCHEDULED', 'IN_PROGRESS') AND x.scheduled_start < now() + interval '2 days'
                UNION ALL
                SELECT 'CONFIRM', 'Confirm a quotation medically', w.name || ', ' || q.reference, '/doctor/quotations', q.sent_at, q.sent_at < now() - interval '2 days'
                FROM quotations q JOIN who w ON w.id = q.case_id WHERE q.status = 'SENT' AND q.doctor_confirmed_at IS NULL
                UNION ALL
                SELECT 'FOLLOW_UP', 'Read a follow-up answer', u.full_name || ', ' || f.title, '/doctor/follow-ups', f.responded_at, f.needs_attention
                FROM follow_ups f JOIN patient_profiles pp ON pp.id = f.patient_id JOIN users u ON u.id = pp.user_id WHERE f.doctor_id = :doctor AND f.status = 'RESPONDED'
                """));
    }

    @Override
    public WorkDashboard administration() {
        Map<String, Object> p = Map.of();
        List<Metric> metrics = List.of(
                metric(p, "Approvals", "Profiles, packages and certificates", "/admin/approvals", """
                        SELECT (SELECT count(*) FROM hospitals WHERE status = 'PENDING_REVIEW') + (SELECT count(*) FROM doctors WHERE status = 'PENDING_REVIEW')
                            + (SELECT count(*) FROM hospital_treatments WHERE status = 'PENDING_REVIEW') + (SELECT count(*) FROM hospital_accreditations WHERE status = 'SUBMITTED')"""),
                metric(p, "Without a coordinator", "Patients to assign", "/admin/coordinators", """
                        SELECT count(*) FROM patient_profiles p WHERE p.verification_status <> 'NOT_SUBMITTED'
                        AND NOT EXISTS (SELECT 1 FROM patient_assignments a WHERE a.patient_id = p.id AND a.ended_at IS NULL)"""),
                metric(p, "Refunds", "Waiting for a decision", "/admin/refunds", "SELECT count(*) FROM refunds WHERE status = 'REQUESTED'"),
                metric(p, "Reviews", "Waiting for moderation", "/admin/reviews", "SELECT count(*) FROM reviews WHERE status = 'PENDING' AND publish_consent"),
                metric(p, "Data requests", "Patients who want their data deleted", "/admin/data-requests", "SELECT count(*) FROM data_requests WHERE status = 'OPEN'"));
        return new WorkDashboard(metrics, items(p, """
                SELECT 'APPROVAL' AS code, 'Review a hospital profile' AS title, name AS detail, '/admin/approvals' AS link, updated_at AS at, updated_at < now() - interval '3 days' AS urgent FROM hospitals WHERE status = 'PENDING_REVIEW'
                UNION ALL SELECT 'APPROVAL', 'Review a doctor profile', full_name, '/admin/approvals', updated_at, updated_at < now() - interval '3 days' FROM doctors WHERE status = 'PENDING_REVIEW'
                UNION ALL SELECT 'APPROVAL', 'Review a package price', h.name || ', ' || t.package_name, '/admin/approvals', t.updated_at, false FROM hospital_treatments t JOIN hospitals h ON h.id = t.hospital_id WHERE t.status = 'PENDING_REVIEW'
                UNION ALL SELECT 'APPROVAL', 'Check a certificate', h.name || ', ' || a.body, '/admin/approvals', a.updated_at, false FROM hospital_accreditations a JOIN hospitals h ON h.id = a.hospital_id WHERE a.status = 'SUBMITTED'
                UNION ALL SELECT 'REFUND', 'Decide on a refund', y.reference, '/admin/refunds', r.created_at, true FROM refunds r JOIN payments y ON y.id = r.payment_id WHERE r.status = 'REQUESTED'
                UNION ALL SELECT 'DATA_REQUEST', CASE d.request_type WHEN 'EXPORT' THEN 'Prepare a data export' ELSE 'Handle a deletion request' END, u.full_name, '/admin/data-requests', d.created_at,
                    d.created_at < now() - interval '14 days' FROM data_requests d JOIN patient_profiles p ON p.id = d.patient_id JOIN users u ON u.id = p.user_id WHERE d.status = 'OPEN'
                UNION ALL SELECT 'REVIEW', 'Decide on a patient review', display_name || ', ' || title, '/admin/reviews', created_at, false FROM reviews WHERE status = 'PENDING' AND publish_consent
                UNION ALL SELECT 'PAYMENT_EVENT', 'Check a payment event that did not match', COALESCE(detail, event_type), '/admin/payments', created_at, true FROM payment_webhook_events
                    WHERE status = 'FAILED' AND created_at > now() - interval '14 days'
                """ + SET_UP));
    }

    private Metric metric(Map<String, Object> params, String label, String hint, String link, String sql) {
        return new Metric(label, jdbc.sql(sql).params(params).query(Long.class).single(), hint, link);
    }

    private List<WorkItem> items(Map<String, Object> params, String sql) {
        return jdbc.sql("SELECT * FROM (" + sql + ") w ORDER BY urgent DESC NULLS LAST, at NULLS LAST LIMIT 30").params(params)
                .query((rs, n) -> new WorkItem(rs.getString("code"), rs.getString("title"), rs.getString("detail"), rs.getString("link"), Rows.instant(rs, "at"), rs.getBoolean("urgent"))).list();
    }
}
