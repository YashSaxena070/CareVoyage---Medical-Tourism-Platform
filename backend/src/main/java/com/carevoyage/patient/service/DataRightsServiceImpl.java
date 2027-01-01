package com.carevoyage.patient.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.cache.CatalogueCache;
import com.carevoyage.common.crypto.CryptoService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.Ids;
import com.carevoyage.consent.service.ConsentService.SharingConsentRevoked;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.patient.dto.PatientDtos.DataRequestDecision;
import com.carevoyage.patient.dto.PatientDtos.DataRequestView;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.user.dto.UserDtos.StatusRequest;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.entity.UserStatus;
import com.carevoyage.user.service.UserService;

import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class DataRightsServiceImpl implements DataRightsService {
    private static final String SELECT = """
            SELECT dr.*, u.full_name, pp.patient_number, CASE
                WHEN dr.status <> 'OPEN' THEN NULL
                WHEN EXISTS (SELECT 1 FROM inquiry_hospitals ih JOIN treatment_inquiries ti ON ti.id = ih.inquiry_id WHERE ti.patient_id = pp.id AND ih.status = 'ADMITTED')
                    THEN 'The patient is in hospital.'
                WHEN EXISTS (SELECT 1 FROM invoices i WHERE i.patient_id = pp.id AND i.status IN ('ISSUED', 'PARTIALLY_PAID')) THEN 'An invoice is still open.'
                WHEN EXISTS (SELECT 1 FROM refunds r JOIN payments p ON p.id = r.payment_id WHERE p.patient_id = pp.id AND r.status IN ('REQUESTED', 'PROCESSING'))
                    THEN 'A refund is still open.' END AS obstacle
            FROM data_requests dr JOIN patient_profiles pp ON pp.id = dr.patient_id JOIN users u ON u.id = pp.user_id\s""";

    private static final String ENDED = "CASE WHEN status IN ('REQUESTED', 'CONFIRMED') THEN 'CANCELLED' ELSE status END";

    private static final List<String> ERASURE = List.of("""
            UPDATE medical_documents SET original_filename = 'erased', review_reason = CASE WHEN review_reason IS NULL THEN NULL ELSE 'Erased' END, deleted_at = COALESCE(deleted_at, now()), deleted_by = COALESCE(deleted_by, :by),
                retention_until = LEAST(retention_until, now()), updated_at = now() WHERE patient_id = :patient""",
            "DELETE FROM document_extractions WHERE document_id IN (SELECT id FROM medical_documents WHERE patient_id = :patient)",
            "UPDATE patient_consents SET revoked_at = COALESCE(revoked_at, now()), updated_at = now() WHERE patient_id = :patient",
            """
            UPDATE treatment_inquiries SET medical_history = :erased, updated_at = now(),
                closed_reason = CASE WHEN status IN ('COMPLETED', 'CLOSED', 'CANCELLED') THEN closed_reason ELSE 'The patient asked for deletion' END,
                status = CASE WHEN status IN ('COMPLETED', 'CLOSED', 'CANCELLED') THEN status ELSE 'CLOSED' END WHERE patient_id = :patient""",
            "UPDATE messages SET body = :erased, updated_at = now() WHERE conversation_id IN (SELECT id FROM conversations WHERE patient_id = :patient)",
            "DELETE FROM internal_notes WHERE patient_id = :patient",
            "DELETE FROM patient_contacts WHERE patient_id = :patient",
            """
            UPDATE follow_ups SET patient_response = NULL, needs_attention = false, updated_at = now(),
                status = CASE WHEN status IN ('SCHEDULED', 'RESPONDED') THEN 'CANCELLED' ELSE status END WHERE patient_id = :patient""",
            "UPDATE tasks SET status = 'CANCELLED', updated_at = now() WHERE patient_id = :patient AND status IN ('OPEN', 'IN_PROGRESS')",
            "UPDATE tasks SET escalation_reason = 'Erased', updated_at = now() WHERE patient_id = :patient AND escalation_reason IS NOT NULL",
            "UPDATE patient_assignments SET ended_at = now(), updated_at = now() WHERE patient_id = :patient AND ended_at IS NULL",
            "UPDATE journey_history SET update_reason = 'Erased', updated_at = now() WHERE journey_id = (SELECT id FROM patient_journeys WHERE patient_id = :patient)",
            """
            UPDATE patient_journeys SET assigned_coordinator_id = NULL, expected_arrival_date = NULL, expected_departure_date = NULL, updated_at = now(),
                journey_status = CASE WHEN journey_status = 'COMPLETED' THEN journey_status ELSE 'CANCELLED' END WHERE patient_id = :patient""",
            "UPDATE travel_itineraries SET note = NULL, updated_at = now() WHERE patient_id = :patient",
            "UPDATE travel_bookings SET detail = NULL, confirmation_code = NULL, flight_number = NULL, document_id = NULL, status = " + ENDED + ", updated_at = now() WHERE patient_id = :patient",
            "UPDATE transport_bookings SET flight_number = NULL, status = " + ENDED + ", updated_at = now() WHERE patient_id = :patient",
            "UPDATE accommodation_bookings SET confirmation_code = NULL, status = " + ENDED + ", updated_at = now() WHERE patient_id = :patient",
            "UPDATE invoices SET status = 'VOID', updated_at = now() WHERE patient_id = :patient AND status = 'DRAFT'",
            """
            UPDATE reviews SET patient_id = NULL, display_name = 'Erased', title = 'Erased', body = 'Erased', publish_consent = false, status = 'REJECTED', updated_at = now()
            WHERE patient_id = :patient""",
            """
            UPDATE patient_profiles SET city = NULL, emergency_contact_name = '-', emergency_contact_phone = '-', emergency_contact_relation = '-',
                date_of_birth = date_trunc('year', date_of_birth)::date, updated_at = now() WHERE id = :patient""",
            "DELETE FROM leads WHERE lower(email) = lower(:email)",
            "DELETE FROM notifications WHERE user_id = :user",
            "DELETE FROM one_time_codes WHERE user_id = :user",
            "DELETE FROM mfa_recovery_codes WHERE user_id = :user",
            "DELETE FROM refresh_tokens WHERE user_id = :user");

    private final JdbcClient jdbc;
    private final PatientService patients;
    private final PatientProfileRepository profiles;
    private final UserService users;
    private final NotificationService notifications;
    private final ApplicationEventPublisher events;
    private final CryptoService crypto;
    private final AuditService audit;
    private final CatalogueCache catalogue;

    @Override
    @Transactional
    public Map<String, Object> export(AuthUser me) {
        UUID id = me.patientId();
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("exportedAt", Instant.now());
        data.put("profile", patients.profile(id));
        data.put("journey", rows("SELECT case_id, current_stage, journey_status, expected_arrival_date, expected_departure_date, completion_date FROM patient_journeys WHERE patient_id = :id", id));
        data.put("journeyHistory", rows("SELECT h.previous_stage, h.new_stage, h.journey_status, h.changed_at FROM journey_history h JOIN patient_journeys j ON j.id = h.journey_id WHERE j.patient_id = :id ORDER BY h.changed_at", id));
        data.put("consents", rows("SELECT consent_type, policy_version, statement, granted_at, revoked_at FROM patient_consents WHERE patient_id = :id ORDER BY granted_at", id));
        data.put("documents", rows("SELECT original_filename, category, document_type, review_status, review_reason, size_bytes, created_at, retention_until, deleted_at FROM medical_documents WHERE patient_id = :id ORDER BY created_at", id));
        List<Map<String, Object>> inquiries = rows("SELECT ti.reference, t.name AS treatment, ti.status, ti.medical_history, ti.created_at FROM treatment_inquiries ti JOIN treatments t ON t.id = ti.treatment_id WHERE ti.patient_id = :id ORDER BY ti.created_at", id);
        inquiries.forEach(row -> row.computeIfPresent("medical_history", (k, v) -> crypto.decryptText(v.toString())));
        data.put("inquiries", inquiries);
        data.put("consultations", rows("SELECT d.full_name AS doctor, c.status, c.scheduled_start FROM consultations c JOIN doctors d ON d.id = c.doctor_id WHERE c.patient_id = :id ORDER BY c.created_at", id));
        data.put("quotations", rows("SELECT reference, title, status, total_inr, valid_until FROM quotations WHERE patient_id = :id AND status <> 'DRAFT' ORDER BY created_at", id));
        data.put("invoices", rows("SELECT invoice_number, invoice_type, status, total_inr, paid_inr, issued_at FROM invoices WHERE patient_id = :id AND status <> 'DRAFT' ORDER BY created_at", id));
        data.put("payments", rows("SELECT reference, status, amount_inr, charge_currency, charge_amount, paid_at FROM payments WHERE patient_id = :id ORDER BY created_at", id));
        jdbc.sql("INSERT INTO data_requests (id, patient_id, request_type, status, handled_at) VALUES (:id, :patient, 'EXPORT', 'COMPLETED', now())")
                .param("id", Ids.next()).param("patient", id).update();
        audit.record(me, "DATA_EXPORTED", "patient", id, id, "Patient downloaded their data");
        return data;
    }

    private List<Map<String, Object>> rows(String sql, UUID id) {
        return jdbc.sql(sql).param("id", id).query().listOfRows();
    }

    @Override
    @Transactional
    public DataRequestView requestDeletion(AuthUser me, String note) {
        boolean open = mine(me).stream().anyMatch(r -> r.type().equals("DELETION") && r.status().equals("OPEN"));
        if (open) {
            throw ApiException.conflict("REQUEST_OPEN", "We already received your request and are working on it.");
        }
        UUID id = Ids.next();
        jdbc.sql("INSERT INTO data_requests (id, patient_id, request_type, status, note) VALUES (:id, :patient, 'DELETION', 'OPEN', :note)")
                .param("id", id).param("patient", me.patientId()).param("note", note).update();
        audit.record(me, "DELETION_REQUESTED", "patient", me.patientId(), me.patientId(), "Patient asked for their data to be deleted");
        return find(id);
    }

    @Override
    @Transactional(readOnly = true)
    public List<DataRequestView> mine(AuthUser me) {
        return jdbc.sql(SELECT + "WHERE dr.patient_id = :id ORDER BY dr.created_at DESC").param("id", me.patientId()).query(DataRightsServiceImpl::map).list();
    }

    @Override
    @Transactional(readOnly = true)
    public List<DataRequestView> open() {
        return jdbc.sql(SELECT + "WHERE dr.request_type = 'DELETION' ORDER BY (dr.status = 'OPEN') DESC, dr.created_at DESC LIMIT 100").query(DataRightsServiceImpl::map).list();
    }

    @Override
    @Transactional
    public DataRequestView decide(UUID id, DataRequestDecision decision, AuthUser actor) {
        DataRequestView request = find(id);
        if (!request.status().equals("OPEN")) {
            throw ApiException.conflict("ALREADY_HANDLED", "This request was already handled.");
        }
        if (decision.completed() && request.obstacle() != null) {
            throw ApiException.conflict("DELETION_BLOCKED", "The data cannot be deleted yet. " + request.obstacle());
        }
        jdbc.sql("UPDATE data_requests SET status = :status, note = :note, handled_by = :by, handled_at = now(), updated_at = now() WHERE id = :id")
                .param("status", decision.completed() ? "COMPLETED" : "DECLINED").param("note", decision.note()).param("by", actor.id()).param("id", id).update();
        User account = profiles.findDetailed(request.patientId()).orElseThrow().getUser();
        if (decision.completed()) {
            erase(request.patientId(), account, actor);
            // The message keeps the old address until it is sent, see NotificationRetentionJob
            notifications.notify(account, NotificationType.DELETION_COMPLETED, null);
            forget(account);
            users.changeStatus(account.getId(), new StatusRequest(UserStatus.CLOSED, "The patient asked for deletion"), actor);
        } else {
            notifications.notify(account, NotificationType.DELETION_DECLINED, "/patient/privacy", decision.note());
        }
        audit.record(actor, "DELETION_DECIDED", "patient", request.patientId(), request.patientId(), (decision.completed() ? "Completed: " : "Declined: ") + decision.note());
        return find(id);
    }

    /**
     * Removes the files, the contact details and the patient's own words, and ends every running case and booking. Invoices, payments, quotations,
     * the assessments of the doctors and the audit trail have a retention period set by law and stay, together with the name and the year of birth.
     */
    private void erase(UUID patient, User account, AuthUser actor) {
        jdbc.sql("""
                        SELECT inquiry_id, hospital_id FROM patient_consents
                        WHERE patient_id = :patient AND consent_type = 'MEDICAL_DATA_SHARING' AND revoked_at IS NULL AND hospital_id IS NOT NULL""")
                .param("patient", patient).query((rs, n) -> new SharingConsentRevoked(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class))).list()
                .forEach(events::publishEvent);
        // The listeners work with entities. Without this they would write the old text back at the end of the transaction
        profiles.flush();
        Map<String, Object> values = Map.of("patient", patient, "user", account.getId(), "email", account.getEmail(), "by", actor.id(),
                "erased", crypto.encryptText("Erased because the patient asked for it."));
        ERASURE.forEach(sql -> jdbc.sql(sql).params(values).update());
        // The website may show a story of this person
        catalogue.changed();
    }

    /** Afterwards nobody can sign in, and the same address can register again. */
    private static void forget(User account) {
        account.setEmail("erased-" + account.getId() + "@erased.invalid");
        account.setPhone(null);
        account.setPasswordHash("erased");
        account.setMfaEnabled(false);
        account.setMfaSecret(null);
        account.setWhatsappOptIn(false);
    }

    private DataRequestView find(UUID id) {
        return jdbc.sql(SELECT + "WHERE dr.id = :id").param("id", id).query(DataRightsServiceImpl::map).optional().orElseThrow(() -> ApiException.notFound("The request"));
    }

    private static DataRequestView map(ResultSet rs, int n) throws SQLException {
        Timestamp handled = rs.getTimestamp("handled_at");
        return new DataRequestView(rs.getObject("id", UUID.class), rs.getString("request_type"), rs.getString("status"), rs.getString("note"),
                rs.getTimestamp("created_at").toInstant(), handled == null ? null : handled.toInstant(), rs.getObject("patient_id", UUID.class),
                rs.getString("full_name"), rs.getString("patient_number"), rs.getString("obstacle"));
    }
}
