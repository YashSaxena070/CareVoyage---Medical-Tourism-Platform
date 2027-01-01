package com.carevoyage.coordinator.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.settings.SettingsService;
import com.carevoyage.coordinator.dto.CoordinatorDtos.AssignmentView;
import com.carevoyage.coordinator.dto.CoordinatorDtos.CoordinatorCard;
import com.carevoyage.coordinator.dto.CoordinatorDtos.CoordinatorUpdate;
import com.carevoyage.coordinator.dto.CoordinatorDtos.CoordinatorView;
import com.carevoyage.coordinator.entity.AssignmentMethod;
import com.carevoyage.coordinator.entity.Coordinator;
import com.carevoyage.coordinator.entity.PatientAssignment;
import com.carevoyage.coordinator.repository.CoordinatorRepository;
import com.carevoyage.coordinator.repository.PatientAssignmentRepository;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.patient.service.JourneyService;
import com.carevoyage.patient.service.PatientNeedsCoordinator;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.entity.UserStatus;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AssignmentServiceImpl implements AssignmentService {
    private static final String LOAD = """
            SELECT c.id, c.user_id, c.languages, c.max_active_patients, c.available, u.full_name, u.email, (u.status = 'ACTIVE') AS active, (u.email_verified_at IS NOT NULL) AS joined,
                   (SELECT count(*) FROM patient_assignments a JOIN patient_profiles pp ON pp.id = a.patient_id
                    WHERE a.coordinator_id = c.id AND a.ended_at IS NULL) AS patients,
                   (SELECT count(*) FROM tasks t WHERE t.assignee_id = c.user_id AND t.status IN ('OPEN', 'IN_PROGRESS')) AS open_tasks,
                   (SELECT count(*) FROM tasks t WHERE t.assignee_id = c.user_id AND t.status IN ('OPEN', 'IN_PROGRESS') AND t.due_at < now()) AS overdue_tasks,
                   (SELECT max(a.assigned_at) FROM patient_assignments a WHERE a.coordinator_id = c.id) AS last_assigned
            FROM coordinators c JOIN users u ON u.id = c.user_id""";

    private final PatientAssignmentRepository assignments;
    private final CoordinatorRepository coordinators;
    private final PatientProfileRepository patients;
    private final UserRepository users;
    private final NotificationService notifications;
    private final SettingsService settings;
    private final AuditService audit;
    private final JourneyService journey;
    private final JdbcClient jdbc;
    private final Clock clock;

    @EventListener
    @Transactional
    public void onPatientNeedsCoordinator(PatientNeedsCoordinator event) {
        if (settings.flag("coordinator.auto_assign")) {
            ensureAssigned(event.patientId(), event.reason());
        } else if (assignments.findByPatientIdAndEndedAtIsNull(event.patientId()).isEmpty()) {
            askAdministrators(patients.findDetailed(event.patientId()).orElseThrow(() -> ApiException.notFound("The patient")), event.reason() + ". Automatic assignment is switched off.");
        }
    }

    private void askAdministrators(PatientProfile patient, String reason) {
        notifications.notifyAll(users.findActiveByRole(RoleCode.SUPER_ADMIN), NotificationType.STAFF_APPROVAL_WAITING, "/admin/coordinators", patient.getUser().getFullName(), reason + " Please choose a coordinator.");
    }

    @Override
    @Transactional
    public void ensureAssigned(UUID patientId, String reason) {
        // Two patients arriving together must not both get the last free place
        jdbc.sql("SELECT pg_advisory_xact_lock(hashtext('coordinator-assignment'))").query((rs, n) -> n).list();
        if (assignments.findByPatientIdAndEndedAtIsNull(patientId).isPresent()) {
            return;
        }
        PatientProfile patient = patients.findDetailed(patientId).orElseThrow(() -> ApiException.notFound("The patient"));
        String language = patient.getUser().getPreferredLanguage();
        Optional<Map<String, Object>> best = jdbc.sql("SELECT * FROM (" + LOAD + """
                        ) x WHERE x.active AND x.joined AND x.available AND x.patients < x.max_active_patients
                        ORDER BY (:language = ANY (x.languages)) DESC, x.patients::numeric / x.max_active_patients, x.open_tasks, x.last_assigned NULLS FIRST LIMIT 1""")
                .param("language", language).query().listOfRows().stream().findFirst();
        if (best.isEmpty()) {
            askAdministrators(patient, "No coordinator has a free place.");
            audit.record(null, "ASSIGNMENT_FAILED", "patient", patientId, patientId, "No coordinator with free capacity");
            return;
        }
        UUID coordinatorId = (UUID) best.get().get("id");
        boolean speaks = coordinators.findById(coordinatorId).orElseThrow().getLanguages().contains(language);
        save(patient, coordinatorId, AssignmentMethod.AUTO, null, reason + ". " + (speaks ? "Speaks the patient's language (" + language + ")" : "No free coordinator speaks " + language)
                + ", " + best.get().get("patients") + " active patients.");
    }

    @Override
    @Transactional
    public void assign(AuthUser admin, UUID patientId, UUID coordinatorId, String reason) {
        jdbc.sql("SELECT pg_advisory_xact_lock(hashtext('coordinator-assignment'))").query((rs, n) -> n).list();
        PatientProfile patient = patients.findDetailed(patientId).orElseThrow(() -> ApiException.notFound("The patient"));
        Coordinator coordinator = coordinators.findById(coordinatorId).orElseThrow(() -> ApiException.notFound("The coordinator"));
        if (users.findById(coordinator.getUserId()).orElseThrow().getStatus() != UserStatus.ACTIVE) {
            throw ApiException.conflict("COORDINATOR_INACTIVE", "This coordinator's account is not active.");
        }
        assignments.findByPatientIdAndEndedAtIsNull(patientId).ifPresent(current -> {
            if (current.getCoordinatorId().equals(coordinatorId)) {
                throw ApiException.conflict("ALREADY_ASSIGNED", "This coordinator already looks after the patient.");
            }
            current.setEndedAt(clock.instant());
            assignments.saveAndFlush(current);
            // Open work moves with the patient
            jdbc.sql("UPDATE tasks SET assignee_id = :next, updated_at = now() WHERE patient_id = :patient AND assignee_id = (SELECT user_id FROM coordinators WHERE id = :previous) AND status IN ('OPEN', 'IN_PROGRESS')")
                    .param("next", coordinator.getUserId()).param("patient", patientId).param("previous", current.getCoordinatorId()).update();
        });
        save(patient, coordinatorId, AssignmentMethod.MANUAL, admin, reason.trim());
    }

    private void save(PatientProfile patient, UUID coordinatorId, AssignmentMethod method, AuthUser actor, String reason) {
        PatientAssignment a = new PatientAssignment();
        a.setPatientId(patient.getId());
        a.setCoordinatorId(coordinatorId);
        a.setMethod(method);
        a.setAssignedBy(actor == null ? null : actor.id());
        a.setAssignedAt(clock.instant());
        a.setReason(reason.length() > 400 ? reason.substring(0, 400) : reason);
        assignments.saveAndFlush(a);
        journey.assignCoordinator(patient.getId(), coordinatorId);
        User coordinator = users.findById(coordinators.findById(coordinatorId).orElseThrow().getUserId()).orElseThrow();
        audit.record(actor, "COORDINATOR_ASSIGNED", "patient", patient.getId(), patient.getId(), coordinator.getFullName() + " (" + method + "): " + a.getReason());
        notifications.notify(patient.getUser(), NotificationType.COORDINATOR_ASSIGNED, "/patient/messages", coordinator.getFullName());
        notifications.notify(coordinator, NotificationType.STAFF_PATIENT_ASSIGNED, "/coordinator/patients/" + patient.getId(), patient.getUser().getFullName());
    }

    @Override
    @Transactional(readOnly = true)
    public List<CoordinatorView> coordinators() {
        return jdbc.sql(LOAD + " ORDER BY u.full_name").query(AssignmentServiceImpl::view).list();
    }

    @Override
    @Transactional
    public CoordinatorView update(AuthUser admin, UUID id, CoordinatorUpdate r) {
        Coordinator c = coordinators.findById(id).orElseThrow(() -> ApiException.notFound("The coordinator"));
        c.setLanguages(new ArrayList<>(r.languages()));
        c.setMaxActivePatients(r.maxActivePatients());
        c.setAvailable(r.available());
        coordinators.saveAndFlush(c);
        audit.record(admin, "COORDINATOR_UPDATED", "coordinator", id, null, "Languages " + r.languages() + ", limit " + r.maxActivePatients() + ", available " + r.available());
        return one(id);
    }

    @Override
    @Transactional(readOnly = true)
    public boolean isAvailable(AuthUser me) {
        return coordinators.findByUserId(me.id()).orElseThrow(() -> ApiException.notFound("The coordinator profile")).isAvailable();
    }

    @Override
    @Transactional
    public void setAvailability(AuthUser me, boolean available) {
        Coordinator c = coordinators.findByUserId(me.id()).orElseThrow(() -> ApiException.notFound("The coordinator profile"));
        c.setAvailable(available);
        audit.record(me, "COORDINATOR_AVAILABILITY", "coordinator", c.getId(), null, available ? "Accepts new patients" : "Accepts no new patients");
    }

    @Override
    @Transactional(readOnly = true)
    public List<AssignmentView> history(UUID patientId) {
        return jdbc.sql("""
                        SELECT u.full_name, a.method, a.assigned_at, a.ended_at, a.reason FROM patient_assignments a JOIN coordinators c ON c.id = a.coordinator_id
                        JOIN users u ON u.id = c.user_id WHERE a.patient_id = :id ORDER BY a.assigned_at DESC""").param("id", patientId)
                .query((rs, n) -> new AssignmentView(rs.getString(1), Rows.enumeration(rs, "method", AssignmentMethod.class), Rows.instant(rs, "assigned_at"), Rows.instant(rs, "ended_at"), rs.getString("reason"))).list();
    }

    @Override
    @Transactional(readOnly = true)
    public CoordinatorCard cardFor(UUID patientId) {
        return jdbc.sql("""
                        SELECT u.full_name, c.languages, c.available, a.assigned_at FROM patient_assignments a JOIN coordinators c ON c.id = a.coordinator_id
                        JOIN users u ON u.id = c.user_id WHERE a.patient_id = :id AND a.ended_at IS NULL""").param("id", patientId)
                .query((rs, n) -> new CoordinatorCard(rs.getString(1), Rows.strings(rs, "languages"), rs.getBoolean("available"), Rows.instant(rs, "assigned_at"),
                        settings.text("agency.support_email"), settings.text("agency.support_phone"))).optional()
                .orElseGet(() -> new CoordinatorCard(null, List.of(), false, null, settings.text("agency.support_email"), settings.text("agency.support_phone")));
    }

    private CoordinatorView one(UUID id) {
        return jdbc.sql(LOAD + " WHERE c.id = :id").param("id", id).query(AssignmentServiceImpl::view).single();
    }

    private static CoordinatorView view(ResultSet rs, int n) throws SQLException {
        int max = rs.getInt("max_active_patients");
        int active = rs.getInt("patients");
        return new CoordinatorView(Rows.uuid(rs, "id"), Rows.uuid(rs, "user_id"), rs.getString("full_name"), rs.getString("email"), Rows.strings(rs, "languages"), max, rs.getBoolean("available"),
                rs.getBoolean("active"), rs.getBoolean("joined"), active, rs.getInt("open_tasks"), rs.getInt("overdue_tasks"), Math.round(100f * active / max));
    }
}
