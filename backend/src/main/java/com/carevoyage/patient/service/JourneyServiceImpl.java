package com.carevoyage.patient.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.ReferenceGenerator;
import com.carevoyage.common.util.States;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.patient.dto.JourneyDtos.JourneyChange;
import com.carevoyage.patient.dto.JourneyDtos.JourneyDetail;
import com.carevoyage.patient.dto.JourneyDtos.JourneyUpdate;
import com.carevoyage.patient.dto.JourneyDtos.JourneyView;
import com.carevoyage.patient.dto.JourneyDtos.StageView;
import com.carevoyage.patient.entity.JourneyHistory;
import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.JourneyStatus;
import com.carevoyage.patient.entity.PatientJourney;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.JourneyHistoryRepository;
import com.carevoyage.patient.repository.PatientJourneyRepository;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.repository.UserRepository;
import com.carevoyage.verification.entity.VerificationStatus;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class JourneyServiceImpl implements JourneyService {
    private final PatientJourneyRepository journeys;
    private final JourneyHistoryRepository history;
    private final PatientProfileRepository patients;
    private final UserRepository users;
    private final ReferenceGenerator references;
    private final AccessPolicy policy;
    private final AuditService audit;
    private final NotificationService notifications;
    private final JdbcClient jdbc;
    private final Clock clock;

    @Override
    @Transactional
    public void start(PatientProfile patient) {
        PatientJourney j = new PatientJourney();
        j.setCaseId(references.medicalCase());
        j.setPatientId(patient.getId());
        change(j, JourneyStage.REGISTRATION, JourneyStatus.PENDING, null, "Account created");
    }

    @Override
    @Transactional
    public void advance(AuthUser actor, PatientProfile patient, JourneyStage stage, String reason) {
        PatientJourney j = lock(patient.getId());
        if (j.getJourneyStatus().isClosed() || !stage.isAfter(j.getCurrentStage())) {
            return;
        }
        // A pause set by the coordinator stays until the coordinator ends it
        change(j, stage, j.getJourneyStatus() == JourneyStatus.ON_HOLD ? JourneyStatus.ON_HOLD : JourneyStatus.IN_PROGRESS, actor, reason);
    }

    @Override
    @Transactional
    public void inquiryReceived(AuthUser actor, PatientProfile patient, String reason) {
        boolean verified = patient.getVerificationStatus() == VerificationStatus.VERIFIED;
        PatientJourney j = lock(patient.getId());
        if (j.getJourneyStatus().isClosed()) {
            change(j, verified ? JourneyStage.DOCUMENT_REVIEW : JourneyStage.IDENTITY_VERIFICATION, JourneyStatus.IN_PROGRESS, actor, reason);
        } else if (verified) {
            advance(actor, patient, JourneyStage.DOCUMENT_REVIEW, reason);
        }
    }

    @Override
    @Transactional
    public JourneyDetail update(AuthUser me, UUID patientId, JourneyUpdate r) {
        policy.requirePatientAccess(me, patientId);
        PatientJourney j = lock(patientId);
        PatientProfile patient = patients.findDetailed(patientId).orElseThrow(() -> ApiException.notFound("The patient"));
        JourneyStage from = j.getCurrentStage();
        boolean moved = r.stage() != from;
        if (moved && !allowed(j, patient).contains(r.stage())) {
            throw ApiException.conflict("STAGE_NOT_ALLOWED", "This step cannot be chosen now. The doctor and the hospital move the case through consultation, admission, treatment and discharge.");
        }
        if ((r.stage() == JourneyStage.COMPLETED) != (r.status() == JourneyStatus.COMPLETED)) {
            throw ApiException.badRequest("STATUS_MISMATCH", "A finished journey has the stage and the status \"Completed\".");
        }
        if (r.status() == JourneyStatus.PENDING && j.getJourneyStatus() != JourneyStatus.PENDING) {
            throw ApiException.badRequest("STATUS_MISMATCH", "A journey that has begun cannot wait for its start again.");
        }
        if (r.status().isClosed() && jdbc.sql("SELECT EXISTS (SELECT 1 FROM treatment_inquiries WHERE patient_id = :id AND status NOT IN ('COMPLETED', 'CLOSED', 'CANCELLED'))")
                .param("id", patientId).query(Boolean.class).single()) {
            throw ApiException.conflict("INQUIRIES_OPEN", "Close the open inquiries of this patient first.");
        }
        if (!hasTravelPlan(patientId)) {
            if (r.expectedArrivalDate() != null && r.expectedDepartureDate() != null && r.expectedDepartureDate().isBefore(r.expectedArrivalDate())) {
                throw ApiException.badRequest("INVALID_DATE", "The departure must be after the arrival.");
            }
            j.setExpectedArrivalDate(r.expectedArrivalDate());
            j.setExpectedDepartureDate(r.expectedDepartureDate());
        }
        String reason = r.reason().trim();
        if (moved || r.status() != j.getJourneyStatus()) {
            change(j, r.stage(), r.status(), me, reason);
            notifications.notify(patient.getUser(), NotificationType.JOURNEY_STAGE_UPDATED, "/patient", j.getCaseId());
        } else {
            journeys.saveAndFlush(j);
        }
        audit.record(me, "JOURNEY_UPDATED", "patient_journey", j.getId(), patientId,
                j.getCaseId() + ": " + States.label(from) + " -> " + States.label(r.stage()) + ", " + States.label(r.status()) + ". " + reason);
        return detail(me, patientId);
    }

    /** The only place that changes a stage or a status, so that the history is complete. */
    private void change(PatientJourney j, JourneyStage stage, JourneyStatus status, AuthUser actor, String reason) {
        Instant now = clock.instant();
        JourneyHistory entry = new JourneyHistory();
        entry.setPreviousStage(j.getCurrentStage());
        if (stage != j.getCurrentStage()) {
            j.setCurrentStage(stage);
            j.setStageSince(now);
        }
        j.setJourneyStatus(status);
        j.setCompletionDate(status == JourneyStatus.COMPLETED ? LocalDate.now(clock) : null);
        journeys.saveAndFlush(j);
        entry.setJourneyId(j.getId());
        entry.setNewStage(stage);
        entry.setJourneyStatus(status);
        entry.setUpdatedBy(actor == null ? null : actor.id());
        entry.setUpdateReason(reason.length() > 300 ? reason.substring(0, 300) : reason);
        entry.setChangedAt(now);
        history.saveAndFlush(entry);
    }

    /** What the agency may choose. It never sets a clinical stage, never jumps over one that has not happened, and never ends a hospital stay. */
    private List<JourneyStage> allowed(PatientJourney j, PatientProfile patient) {
        JourneyStage current = j.getCurrentStage();
        if (current == JourneyStage.HOSPITAL_ADMISSION || current == JourneyStage.TREATMENT) {
            return List.of();
        }
        boolean verified = patient.getVerificationStatus() == VerificationStatus.VERIFIED;
        Set<JourneyStage> reached = history.findByJourneyIdOrderByChangedAtAscCreatedAtAsc(j.getId()).stream().map(JourneyHistory::getNewStage).collect(Collectors.toSet());
        return Arrays.stream(JourneyStage.values())
                .filter(stage -> stage != current && stage != JourneyStage.REGISTRATION && !stage.isClinical() && (verified || !stage.isAfter(JourneyStage.IDENTITY_VERIFICATION)))
                .filter(stage -> Arrays.stream(JourneyStage.values()).noneMatch(between -> between.isClinical() && between.isAfter(current) && stage.isAfter(between) && !reached.contains(between)))
                .toList();
    }

    @Override
    @Transactional
    public void assignCoordinator(UUID patientId, UUID coordinatorId) {
        lock(patientId).setAssignedCoordinatorId(coordinatorId);
    }

    @Override
    @Transactional
    public void planTravel(UUID patientId, LocalDate arrival, LocalDate departure) {
        PatientJourney j = lock(patientId);
        j.setExpectedArrivalDate(arrival);
        j.setExpectedDepartureDate(departure);
    }

    @Override
    @Transactional(readOnly = true)
    public JourneyStage stageOf(UUID patientId) {
        return require(patientId).getCurrentStage();
    }

    @Override
    @Transactional(readOnly = true)
    public JourneyView view(UUID patientId) {
        PatientJourney j = require(patientId);
        return view(j, history.findByJourneyIdOrderByChangedAtAscCreatedAtAsc(j.getId()));
    }

    @Override
    @Transactional(readOnly = true)
    public JourneyDetail detail(AuthUser me, UUID patientId) {
        policy.requirePatientAccess(me, patientId);
        PatientJourney j = require(patientId);
        List<JourneyHistory> entries = history.findByJourneyIdOrderByChangedAtAscCreatedAtAsc(j.getId());
        Map<UUID, String> names = users.findAllById(entries.stream().map(JourneyHistory::getUpdatedBy).filter(id -> id != null).distinct().toList()).stream()
                .collect(Collectors.toMap(User::getId, User::getFullName));
        List<JourneyChange> changes = entries.stream().map(h -> new JourneyChange(h.getPreviousStage(), h.getNewStage(), h.getJourneyStatus(),
                h.getUpdatedBy() == null ? null : names.get(h.getUpdatedBy()), h.getUpdateReason(), h.getChangedAt())).toList().reversed();
        boolean late = jdbc.sql("SELECT " + LATE + " FROM patient_journeys j WHERE j.id = :id").param("id", j.getId()).query(Boolean.class).single();
        return new JourneyDetail(view(j, entries), changes, allowed(j, patients.findById(patientId).orElseThrow()), hasTravelPlan(patientId), late);
    }

    private JourneyView view(PatientJourney j, List<JourneyHistory> entries) {
        JourneyStage current = j.getCurrentStage();
        Map<JourneyStage, Instant> reached = new EnumMap<>(JourneyStage.class);
        entries.stream().filter(h -> h.getPreviousStage() != h.getNewStage()).forEach(h -> reached.put(h.getNewStage(), h.getChangedAt()));
        List<StageView> stages = Arrays.stream(JourneyStage.values()).map(stage -> {
            boolean done = current.isAfter(stage) || j.getJourneyStatus() == JourneyStatus.COMPLETED;
            return new StageView(stage, done ? "DONE" : stage == current ? "CURRENT" : "UPCOMING", done || stage == current ? reached.get(stage) : null);
        }).toList();
        return new JourneyView(j.getCaseId(), current, j.getJourneyStatus(), j.getStageSince(), j.getExpectedArrivalDate(), j.getExpectedDepartureDate(), j.getCompletionDate(), stages);
    }

    private boolean hasTravelPlan(UUID patientId) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM travel_itineraries WHERE patient_id = :id AND arrival_date IS NOT NULL)").param("id", patientId).query(Boolean.class).single();
    }

    private PatientJourney lock(UUID patientId) {
        return journeys.findForUpdate(patientId).orElseThrow(() -> ApiException.notFound("The journey"));
    }

    private PatientJourney require(UUID patientId) {
        return journeys.findByPatientId(patientId).orElseThrow(() -> ApiException.notFound("The journey"));
    }
}
