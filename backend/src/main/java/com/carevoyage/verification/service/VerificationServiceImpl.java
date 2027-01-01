package com.carevoyage.verification.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.States;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.coordinator.service.CareTeam;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DocumentView;
import com.carevoyage.medicaldocument.entity.DocumentCategory;
import com.carevoyage.medicaldocument.entity.DocumentReviewStatus;
import com.carevoyage.medicaldocument.service.DocumentService;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.patient.service.JourneyService;
import com.carevoyage.patient.service.PatientNeedsCoordinator;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.repository.UserRepository;
import com.carevoyage.verification.dto.VerificationDtos.PatientVerification;
import com.carevoyage.verification.dto.VerificationDtos.ResubmissionRequest;
import com.carevoyage.verification.dto.VerificationDtos.VerificationDetail;
import com.carevoyage.verification.dto.VerificationDtos.VerificationEventView;
import com.carevoyage.verification.dto.VerificationDtos.VerificationRow;
import com.carevoyage.verification.entity.IdentityVerification;
import com.carevoyage.verification.entity.IdentityVerificationEvent;
import com.carevoyage.verification.entity.VerificationStatus;
import com.carevoyage.verification.repository.IdentityVerificationEventRepository;
import com.carevoyage.verification.repository.IdentityVerificationRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class VerificationServiceImpl implements VerificationService {
    private static final Map<VerificationStatus, Set<VerificationStatus>> TRANSITIONS = Map.of(
            VerificationStatus.PENDING, Set.of(VerificationStatus.UNDER_REVIEW),
            VerificationStatus.UNDER_REVIEW, Set.of(VerificationStatus.VERIFIED, VerificationStatus.REJECTED, VerificationStatus.RESUBMISSION_REQUIRED),
            VerificationStatus.RESUBMISSION_REQUIRED, Set.of(VerificationStatus.PENDING),
            VerificationStatus.REJECTED, Set.of(VerificationStatus.RESUBMISSION_REQUIRED));
    private static final String SELECT = """
            SELECT v.*, u.full_name AS patient_name, u.email, u.phone, pp.patient_number, pp.date_of_birth, c.name AS country_name, r.full_name AS reviewer_name,
                   (SELECT count(*) FROM medical_documents d WHERE d.patient_id = v.patient_id AND d.category = 'IDENTITY' AND d.deleted_at IS NULL) AS document_count""";
    private static final String FROM = """
             FROM identity_verifications v JOIN patient_profiles pp ON pp.id = v.patient_id JOIN users u ON u.id = pp.user_id
            JOIN countries c ON c.id = pp.country_id LEFT JOIN users r ON r.id = v.reviewer_id""";

    private final IdentityVerificationRepository verifications;
    private final IdentityVerificationEventRepository history;
    private final PatientProfileRepository patients;
    private final DocumentService documents;
    private final NotificationService notifications;
    private final UserRepository users;
    private final CareTeam careTeam;
    private final AccessPolicy policy;
    private final AuditService audit;
    private final JourneyService journey;
    private final ApplicationEventPublisher events;
    private final PagedQuery paged;
    private final JdbcClient jdbc;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public PatientVerification ofPatient(UUID patientId) {
        VerificationStatus status = patients.findById(patientId).orElseThrow(() -> ApiException.notFound("The patient")).getVerificationStatus();
        IdentityVerification v = verifications.findByPatientId(patientId).orElse(null);
        List<DocumentView> identity = documents.ofPatient(patientId, DocumentCategory.IDENTITY);
        boolean open = status == VerificationStatus.NOT_SUBMITTED || status == VerificationStatus.RESUBMISSION_REQUIRED;
        return new PatientVerification(status, v == null ? null : v.getSubmittedAt(), v == null ? null : v.getReviewedAt(),
                v == null ? null : v.getRejectionReason(), v == null ? null : v.getResubmissionInstructions(),
                v == null ? List.of() : v.getMissingDocuments(), identity, open && !identity.isEmpty(), v == null ? List.of() : events(v.getId(), true));
    }

    @Override
    @Transactional
    public PatientVerification submit(AuthUser me) {
        PatientProfile patient = patients.findDetailed(me.patientId()).orElseThrow(() -> ApiException.notFound("The patient"));
        if (documents.ofPatient(patient.getId(), DocumentCategory.IDENTITY).stream().allMatch(d -> d.reviewStatus() == DocumentReviewStatus.REJECTED)) {
            throw ApiException.badRequest("IDENTITY_DOCUMENT_REQUIRED", "Upload your passport or national ID first.");
        }
        IdentityVerification v = verifications.findByPatientId(patient.getId()).orElse(null);
        if (v == null) {
            v = new IdentityVerification();
            v.setPatientId(patient.getId());
        } else {
            requireTransition(v.getStatus(), VerificationStatus.PENDING);
            v.setAttempt(v.getAttempt() + 1);
        }
        v.setSubmittedAt(clock.instant());
        v.setReviewerId(null);
        v.setReviewedAt(null);
        v.setResubmissionInstructions(null);
        v.setMissingDocuments(new ArrayList<>());
        change(v, patient, VerificationStatus.PENDING, v.getAttempt() == 1 ? "Sent for review" : "Sent again after a correction", me);
        notifications.notify(patient.getUser(), NotificationType.VERIFICATION_RECEIVED, "/patient/verification");
        Set<User> reviewers = new LinkedHashSet<>(careTeam.coordinatorOf(patient.getId()).map(List::of).orElseGet(() -> users.findActiveByRole(RoleCode.AGENCY_COORDINATOR)));
        if (reviewers.isEmpty()) {
            reviewers.addAll(users.findActiveByRole(RoleCode.SUPER_ADMIN));
        }
        notifications.notifyAll(reviewers, NotificationType.STAFF_VERIFICATION_WAITING, "/coordinator/verifications/" + v.getId(), patient.getUser().getFullName());
        return ofPatient(patient.getId());
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<VerificationRow> queue(VerificationStatus status, String q, int page, int size) {
        SqlFilter filter = new SqlFilter().and("v.status = :status", "status", status)
                .and("(u.full_name ILIKE '%' || :q || '%' OR pp.patient_number ILIKE '%' || :q || '%')", "q", q);
        return paged.run(SELECT, FROM, filter, "array_position(ARRAY['PENDING','UNDER_REVIEW','RESUBMISSION_REQUIRED','REJECTED','VERIFIED'], v.status::text), v.submitted_at",
                page, size, VerificationServiceImpl::row);
    }

    @Override
    @Transactional(readOnly = true)
    public VerificationDetail detail(AuthUser user, UUID id) {
        return show(require(user, id));
    }

    /** A decision can end the reviewer's own access, for example when a colleague is assigned. The answer to that decision is still shown. */
    private VerificationDetail show(IdentityVerification v) {
        return jdbc.sql(SELECT + FROM + " WHERE v.id = :id").param("id", v.getId()).query((rs, n) -> new VerificationDetail(row(rs, n), rs.getString("email"), rs.getString("phone"),
                Rows.date(rs, "date_of_birth"), v.getRejectionReason(), v.getResubmissionInstructions(), v.getMissingDocuments(),
                documents.ofPatient(v.getPatientId(), DocumentCategory.IDENTITY), events(v.getId(), false))).single();
    }

    @Override
    @Transactional
    public VerificationDetail start(AuthUser user, UUID id) {
        IdentityVerification v = require(user, id);
        requireTransition(v.getStatus(), VerificationStatus.UNDER_REVIEW);
        v.setReviewerId(user.id());
        change(v, patient(v), VerificationStatus.UNDER_REVIEW, "Review started", user);
        return show(v);
    }

    @Override
    @Transactional
    public VerificationDetail approve(AuthUser user, UUID id) {
        IdentityVerification v = require(user, id);
        requireTransition(v.getStatus(), VerificationStatus.VERIFIED);
        PatientProfile patient = patient(v);
        v.setRejectionReason(null);
        finish(v, user);
        documents.decideIdentity(user, patient.getId(), DocumentReviewStatus.APPROVED, null);
        change(v, patient, VerificationStatus.VERIFIED, "Identity confirmed", user);
        boolean asked = jdbc.sql("SELECT EXISTS (SELECT 1 FROM treatment_inquiries WHERE patient_id = :id AND status NOT IN ('COMPLETED', 'CLOSED', 'CANCELLED'))")
                .param("id", patient.getId()).query(Boolean.class).single();
        journey.advance(user, patient, asked ? JourneyStage.DOCUMENT_REVIEW : JourneyStage.MEDICAL_DOCUMENT_COLLECTION, "Identity confirmed");
        notifications.notify(patient.getUser(), NotificationType.VERIFICATION_APPROVED, "/patient/inquiries");
        events.publishEvent(new PatientNeedsCoordinator(patient.getId(), "Identity verified"));
        return show(v);
    }

    @Override
    @Transactional
    public VerificationDetail reject(AuthUser user, UUID id, String reason) {
        IdentityVerification v = require(user, id);
        requireTransition(v.getStatus(), VerificationStatus.REJECTED);
        PatientProfile patient = patient(v);
        v.setRejectionReason(reason.trim());
        finish(v, user);
        documents.decideIdentity(user, patient.getId(), DocumentReviewStatus.REJECTED, reason.trim());
        change(v, patient, VerificationStatus.REJECTED, reason.trim(), user);
        notifications.notify(patient.getUser(), NotificationType.VERIFICATION_REJECTED, "/patient/verification");
        return show(v);
    }

    @Override
    @Transactional
    public VerificationDetail requestResubmission(AuthUser user, UUID id, ResubmissionRequest r) {
        IdentityVerification v = require(user, id);
        requireTransition(v.getStatus(), VerificationStatus.RESUBMISSION_REQUIRED);
        PatientProfile patient = patient(v);
        v.setResubmissionInstructions(r.instructions().trim());
        v.setMissingDocuments(new ArrayList<>(r.missingDocuments()));
        finish(v, user);
        documents.decideIdentity(user, patient.getId(), DocumentReviewStatus.REJECTED, r.instructions().trim());
        change(v, patient, VerificationStatus.RESUBMISSION_REQUIRED, r.instructions().trim(), user);
        notifications.notify(patient.getUser(), NotificationType.VERIFICATION_RESUBMIT, "/patient/verification");
        return show(v);
    }

    private void finish(IdentityVerification v, AuthUser user) {
        v.setReviewerId(user.id());
        v.setReviewedAt(clock.instant());
    }

    private void change(IdentityVerification v, PatientProfile patient, VerificationStatus next, String note, AuthUser actor) {
        VerificationStatus previous = v.getStatus();
        v.setStatus(next);
        verifications.saveAndFlush(v);
        patient.setVerificationStatus(next);
        patients.saveAndFlush(patient);
        IdentityVerificationEvent event = new IdentityVerificationEvent();
        event.setVerificationId(v.getId());
        event.setFromStatus(previous);
        event.setToStatus(next);
        event.setNote(note);
        event.setActorUserId(actor.id());
        history.saveAndFlush(event);
        audit.record(actor, "VERIFICATION_" + next, "identity_verification", v.getId(), v.getPatientId(), (previous == null ? "New" : previous) + " -> " + next);
    }

    private static void requireTransition(VerificationStatus from, VerificationStatus to) {
        if (!TRANSITIONS.getOrDefault(from, Set.of()).contains(to)) {
            throw ApiException.conflict("INVALID_STATUS", "This is not possible while the verification is \"" + States.label(from) + "\".");
        }
    }

    private IdentityVerification require(AuthUser user, UUID id) {
        IdentityVerification v = verifications.findById(id).orElseThrow(() -> ApiException.notFound("The verification"));
        if (!policy.canVerify(user, v.getPatientId())) {
            throw ApiException.forbidden("This case is not waiting for a review and the patient is not assigned to you.");
        }
        return v;
    }

    private PatientProfile patient(IdentityVerification v) {
        return patients.findDetailed(v.getPatientId()).orElseThrow(() -> ApiException.notFound("The patient"));
    }

    /** Patients see that the team acted, not which employee it was. */
    private List<VerificationEventView> events(UUID verificationId, boolean forPatient) {
        return jdbc.sql("""
                        SELECT e.from_status, e.to_status, e.note, e.created_at, u.full_name, r.code FROM identity_verification_events e
                        LEFT JOIN users u ON u.id = e.actor_user_id LEFT JOIN roles r ON r.id = u.role_id
                        WHERE e.verification_id = :id ORDER BY e.created_at DESC""").param("id", verificationId)
                .query((rs, n) -> new VerificationEventView(Rows.enumeration(rs, "from_status", VerificationStatus.class), Rows.enumeration(rs, "to_status", VerificationStatus.class),
                        rs.getString("note"), "PATIENT".equals(rs.getString("code")) ? "Patient" : forPatient ? "CareVoyage team" : rs.getString("full_name"), Rows.instant(rs, "created_at"))).list();
    }

    private static VerificationRow row(ResultSet rs, int n) throws SQLException {
        return new VerificationRow(Rows.uuid(rs, "id"), Rows.uuid(rs, "patient_id"), rs.getString("patient_name"), rs.getString("patient_number"), rs.getString("country_name"),
                Rows.enumeration(rs, "status", VerificationStatus.class), Rows.instant(rs, "submitted_at"), rs.getInt("attempt"), rs.getString("reviewer_name"), rs.getInt("document_count"));
    }
}
