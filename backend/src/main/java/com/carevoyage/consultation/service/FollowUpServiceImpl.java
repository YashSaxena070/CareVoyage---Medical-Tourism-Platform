package com.carevoyage.consultation.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.States;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.consultation.dto.ConsultationDtos.FollowUpAnswer;
import com.carevoyage.consultation.dto.ConsultationDtos.FollowUpRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.FollowUpView;
import com.carevoyage.consultation.entity.FollowUp;
import com.carevoyage.consultation.entity.FollowUpStatus;
import com.carevoyage.consultation.repository.FollowUpRepository;
import com.carevoyage.coordinator.service.CareTeam;
import com.carevoyage.doctor.entity.Doctor;
import com.carevoyage.doctor.repository.DoctorRepository;
import com.carevoyage.inquiry.entity.CaseStatus;
import com.carevoyage.inquiry.entity.InquiryHospital;
import com.carevoyage.inquiry.repository.TreatmentInquiryRepository;
import com.carevoyage.inquiry.service.CaseService;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.patient.service.JourneyService;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class FollowUpServiceImpl implements FollowUpService {
    private static final String SELECT = "SELECT f.id";
    private static final String FROM = " FROM follow_ups f";

    private final FollowUpRepository followUps;
    private final CaseService cases;
    private final TreatmentInquiryRepository inquiries;
    private final PatientProfileRepository patients;
    private final DoctorRepository doctors;
    private final UserRepository users;
    private final JourneyService journey;
    private final NotificationService notifications;
    private final CareTeam careTeam;
    private final AccessPolicy policy;
    private final AuditService audit;
    private final PagedQuery paged;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public List<FollowUpView> ofPatient(UUID patientId) {
        return paged.run(SELECT, FROM, new SqlFilter().and("f.patient_id = :id", "id", patientId), "f.due_at DESC", 0, 100, (rs, n) -> Rows.uuid(rs, "id"))
                .items().stream().map(this::view).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<FollowUpView> search(AuthUser me, FollowUpStatus status, Boolean needsAttention, int page, int size) {
        SqlFilter filter = new SqlFilter().and("f.status = :status", "status", status).and("f.needs_attention = :attention", "attention", needsAttention);
        if (me.is(RoleCode.DOCTOR)) {
            filter.and("f.doctor_id = :own").param("own", me.doctorId());
        } else if (!me.isAdmin()) {
            filter.and("EXISTS (SELECT 1 FROM patient_assignments a WHERE a.patient_id = f.patient_id AND a.ended_at IS NULL AND a.coordinator_id = :own)").param("own", me.coordinatorId());
        }
        PageResponse<UUID> ids = paged.run(SELECT, FROM, filter, "(f.status = 'RESPONDED') DESC, f.due_at", page, size, (rs, n) -> Rows.uuid(rs, "id"));
        return new PageResponse<>(ids.items().stream().map(this::view).toList(), ids.page(), ids.size(), ids.totalItems(), ids.totalPages());
    }

    @Override
    @Transactional
    public FollowUpView createForCase(AuthUser me, UUID caseId, FollowUpRequest r) {
        InquiryHospital c = cases.requireActive(me, caseId);
        States.require(c.getStatus(), CaseStatus.ADMITTED, CaseStatus.DISCHARGED);
        return create(me, inquiries.findById(c.getInquiryId()).orElseThrow().getPatientId(), c.getInquiryId(), me.doctorId(), r);
    }

    @Override
    @Transactional
    public FollowUpView createForPatient(AuthUser me, UUID patientId, FollowUpRequest r) {
        policy.requirePatientAccess(me, patientId);
        return create(me, patientId, null, null, r);
    }

    private FollowUpView create(AuthUser me, UUID patientId, UUID inquiryId, UUID doctorId, FollowUpRequest r) {
        PatientProfile patient = patients.findDetailed(patientId).orElseThrow(() -> ApiException.notFound("The patient"));
        FollowUp f = new FollowUp();
        f.setPatientId(patientId);
        f.setInquiryId(inquiryId);
        f.setDoctorId(doctorId);
        f.setCreatedBy(me.id());
        f.setTitle(r.title().trim());
        f.setInstructions(r.instructions().trim());
        f.setDueAt(r.dueAt());
        followUps.saveAndFlush(f);
        if (journey.stageOf(patientId) == JourneyStage.DISCHARGE) {
            journey.advance(me, patient, JourneyStage.POST_TREATMENT_FOLLOWUP, "First follow-up planned");
        }
        audit.record(me, "FOLLOW_UP_CREATED", "follow_up", f.getId(), patientId, f.getTitle());
        notifications.notify(patient.getUser(), NotificationType.FOLLOW_UP_SCHEDULED, "/patient/follow-ups", f.getTitle());
        return view(f.getId());
    }

    @Override
    @Transactional
    public FollowUpView respond(AuthUser me, UUID id, FollowUpAnswer answer) {
        FollowUp f = followUps.findById(id).filter(x -> x.getPatientId().equals(me.patientId())).orElseThrow(() -> ApiException.notFound("The follow-up"));
        States.require(f.getStatus(), FollowUpStatus.SCHEDULED, FollowUpStatus.RESPONDED);
        f.setPatientResponse(answer.response().trim());
        f.setNeedsAttention(answer.needsAttention());
        f.setRespondedAt(clock.instant());
        f.setStatus(FollowUpStatus.RESPONDED);
        followUps.saveAndFlush(f);
        audit.record(me, "FOLLOW_UP_ANSWERED", "follow_up", id, me.patientId(), answer.needsAttention() ? "The patient asked for help" : "Answered");
        if (answer.needsAttention()) {
            notifications.notifyAll(careTeam.responsibleFor(me.patientId()), NotificationType.STAFF_FOLLOW_UP_ATTENTION, "/coordinator/follow-ups", me.fullName());
            doctorUser(f).ifPresent(u -> notifications.notify(u, NotificationType.STAFF_FOLLOW_UP_ATTENTION, "/doctor/follow-ups", me.fullName()));
        }
        return view(id);
    }

    @Override
    @Transactional
    public FollowUpView complete(AuthUser me, UUID id) {
        FollowUp f = followUps.findById(id).filter(x -> me.is(RoleCode.DOCTOR) ? Objects.equals(x.getDoctorId(), me.doctorId()) : policy.canAccessPatient(me, x.getPatientId()))
                .orElseThrow(() -> ApiException.notFound("The follow-up"));
        States.require(f.getStatus(), FollowUpStatus.SCHEDULED, FollowUpStatus.RESPONDED);
        f.setStatus(FollowUpStatus.COMPLETED);
        f.setNeedsAttention(false);
        f.setCompletedAt(clock.instant());
        followUps.saveAndFlush(f);
        audit.record(me, "FOLLOW_UP_COMPLETED", "follow_up", id, f.getPatientId(), f.getTitle());
        return view(id);
    }

    private Optional<User> doctorUser(FollowUp f) {
        return f.getDoctorId() == null ? Optional.empty() : doctors.findById(f.getDoctorId()).map(Doctor::getUserId).flatMap(users::findById);
    }

    private FollowUpView view(UUID id) {
        FollowUp f = followUps.findById(id).orElseThrow();
        return new FollowUpView(f.getId(), f.getPatientId(), patients.findDetailed(f.getPatientId()).orElseThrow().getUser().getFullName(), f.getTitle(), f.getInstructions(),
                f.getDueAt(), f.getStatus(), f.getPatientResponse(), f.getRespondedAt(), f.isNeedsAttention(), users.findById(f.getCreatedBy()).map(User::getFullName).orElse(null),
                f.getDoctorId() == null ? null : doctors.findById(f.getDoctorId()).map(Doctor::getFullName).orElse(null));
    }
}
