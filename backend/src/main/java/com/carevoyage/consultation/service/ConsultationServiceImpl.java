package com.carevoyage.consultation.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.settings.SettingsService;
import com.carevoyage.common.util.States;
import com.carevoyage.common.util.Zones;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.consultation.dto.ConsultationDtos.AssessmentRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.AssessmentView;
import com.carevoyage.consultation.dto.ConsultationDtos.ConsultationView;
import com.carevoyage.consultation.dto.ConsultationDtos.JoinLink;
import com.carevoyage.consultation.dto.ConsultationDtos.ProposeConsultationRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.SlotView;
import com.carevoyage.consultation.entity.AssessmentOutcome;
import com.carevoyage.consultation.entity.Consultation;
import com.carevoyage.consultation.entity.ConsultationSlot;
import com.carevoyage.consultation.entity.ConsultationStatus;
import com.carevoyage.consultation.entity.SlotStatus;
import com.carevoyage.consultation.entity.TreatmentAssessment;
import com.carevoyage.consultation.repository.ConsultationRepository;
import com.carevoyage.consultation.repository.ConsultationSlotRepository;
import com.carevoyage.consultation.repository.TreatmentAssessmentRepository;
import com.carevoyage.consultation.video.VideoProvider;
import com.carevoyage.coordinator.service.CareTeam;
import com.carevoyage.doctor.entity.Doctor;
import com.carevoyage.doctor.repository.DoctorRepository;
import com.carevoyage.inquiry.entity.CaseStatus;
import com.carevoyage.inquiry.entity.InquiryHospital;
import com.carevoyage.inquiry.entity.InquiryStatus;
import com.carevoyage.inquiry.entity.TreatmentInquiry;
import com.carevoyage.inquiry.repository.InquiryHospitalRepository;
import com.carevoyage.inquiry.repository.TreatmentInquiryRepository;
import com.carevoyage.inquiry.service.CaseEnded;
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
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ConsultationServiceImpl implements ConsultationService {
    private static final Duration OPEN_AFTER_END = Duration.ofMinutes(60);
    private static final String SELECT = """
            SELECT c.*, ti.reference, t.name AS treatment_name, t.slug AS treatment_slug, u.full_name AS patient_name, h.name AS hospital_name,
                   h.slug AS hospital_slug, d.full_name AS doctor_name""";
    private static final String FROM = """
             FROM consultations c JOIN treatment_inquiries ti ON ti.id = c.inquiry_id JOIN treatments t ON t.id = ti.treatment_id
            JOIN patient_profiles pp ON pp.id = c.patient_id JOIN users u ON u.id = pp.user_id JOIN hospitals h ON h.id = c.hospital_id JOIN doctors d ON d.id = c.doctor_id""";

    private final ConsultationRepository consultations;
    private final ConsultationSlotRepository slots;
    private final TreatmentAssessmentRepository assessments;
    private final CaseService cases;
    private final InquiryHospitalRepository caseRows;
    private final TreatmentInquiryRepository inquiries;
    private final PatientProfileRepository patients;
    private final DoctorRepository doctors;
    private final JourneyService journey;
    private final VideoProvider video;
    private final SettingsService settings;
    private final NotificationService notifications;
    private final UserRepository users;
    private final CareTeam careTeam;
    private final AccessPolicy policy;
    private final AuditService audit;
    private final PagedQuery paged;
    private final JdbcClient jdbc;
    private final Clock clock;

    @Override
    @Transactional
    public ConsultationView propose(AuthUser me, UUID caseId, ProposeConsultationRequest r) {
        InquiryHospital c = cases.requireActive(me, caseId);
        States.require(c.getStatus(), CaseStatus.ACCEPTED, CaseStatus.CONSULTED);
        Doctor doctor = doctors.findById(c.getDoctorId()).orElseThrow(() -> ApiException.conflict("DOCTOR_REQUIRED", "Assign a doctor to the case first."));
        List<ConsultationSlot> offered = slots.findForUpdate(Set.copyOf(r.slotIds()));
        if (offered.size() != Set.copyOf(r.slotIds()).size() || !offered.stream().allMatch(s -> isFree(s, doctor.getId()))) {
            throw ApiException.conflict("SLOT_UNAVAILABLE", "One of these times is no longer free. Reload the calendar and choose again.");
        }
        UUID patientId = inquiries.findById(c.getInquiryId()).orElseThrow().getPatientId();
        Consultation x = new Consultation();
        x.setInquiryId(c.getInquiryId());
        x.setCaseId(caseId);
        x.setPatientId(patientId);
        x.setHospitalId(c.getHospitalId());
        x.setDoctorId(doctor.getId());
        x.setStatus(ConsultationStatus.PROPOSED);
        x.setLanguage(r.language());
        x.setInterpreterRequired(r.interpreterRequired());
        x.setNoteToPatient(StringUtils.hasText(r.noteToPatient()) ? r.noteToPatient().trim() : null);
        x.setFeeInr(doctor.getConsultationFeeInr());
        consultations.saveAndFlush(x);
        offered.forEach(s -> {
            s.setStatus(SlotStatus.OFFERED);
            s.setConsultationId(x.getId());
        });
        slots.saveAllAndFlush(offered);
        cases.progress(c, CaseStatus.CONSULTATION_PROPOSED, InquiryStatus.CONSULTATION);
        audit.record(me, "CONSULTATION_PROPOSED", "consultation", x.getId(), patientId, offered.size() + " times offered by " + doctor.getFullName());
        notifications.notify(patient(patientId).getUser(), NotificationType.CONSULTATION_PROPOSED, "/patient/consultations", doctor.getFullName());
        return view(me, x.getId());
    }

    private boolean isFree(ConsultationSlot s, UUID doctorId) {
        return s.getDoctorId().equals(doctorId) && s.getStatus() == SlotStatus.AVAILABLE && s.getStartsAt().isAfter(clock.instant().plus(Duration.ofHours(1)));
    }

    @Override
    @Transactional(readOnly = true)
    public List<ConsultationView> ofPatient(AuthUser viewer, UUID patientId) {
        return enrich(viewer, jdbc.sql(SELECT + FROM + " WHERE c.patient_id = :id ORDER BY c.created_at DESC").param("id", patientId).query(ConsultationServiceImpl::row).list());
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ConsultationView> search(AuthUser me, ConsultationStatus status, UUID caseId, boolean upcoming, int page, int size) {
        SqlFilter filter = new SqlFilter().and("c.status = :status", "status", status).and("c.case_id = :case", "case", caseId);
        if (upcoming) {
            filter.and("c.status IN ('SCHEDULED', 'IN_PROGRESS') AND c.scheduled_end > now() - interval '1 hour'");
        }
        switch (me.role()) {
            case HOSPITAL_ADMIN -> filter.and("c.hospital_id = :own").param("own", me.hospitalId());
            case DOCTOR -> filter.and("c.doctor_id = :own").param("own", me.doctorId());
            case AGENCY_COORDINATOR -> filter.and("EXISTS (SELECT 1 FROM patient_assignments a WHERE a.patient_id = c.patient_id AND a.ended_at IS NULL AND a.coordinator_id = :own)").param("own", me.coordinatorId());
            case SUPER_ADMIN -> {
            }
            default -> filter.and("false");
        }
        PageResponse<ConsultationView> result = paged.run(SELECT, FROM, filter, upcoming ? "c.scheduled_start" : "COALESCE(c.scheduled_start, c.created_at) DESC", page, size, ConsultationServiceImpl::row);
        return new PageResponse<>(enrich(me, result.items()), result.page(), result.size(), result.totalItems(), result.totalPages());
    }

    @Override
    @Transactional
    public ConsultationView selectSlot(AuthUser me, UUID id, UUID slotId) {
        Consultation x = lockOwn(me, id);
        States.require(x.getStatus(), ConsultationStatus.PROPOSED);
        List<ConsultationSlot> offered = slots.findByConsultationForUpdate(id);
        ConsultationSlot chosen = offered.stream().filter(s -> s.getId().equals(slotId) && s.getStatus() == SlotStatus.OFFERED && s.getStartsAt().isAfter(clock.instant()))
                .findFirst().orElseThrow(() -> ApiException.conflict("SLOT_UNAVAILABLE", "This time is no longer available. Choose another one."));
        offered.forEach(s -> {
            if (s == chosen) {
                s.setStatus(SlotStatus.BOOKED);
            } else if (s.getStatus() == SlotStatus.OFFERED) {
                release(s);
            }
        });
        slots.saveAllAndFlush(offered);
        x.setScheduledStart(chosen.getStartsAt());
        x.setScheduledEnd(chosen.getEndsAt());
        x.setMeetingProvider(video.name());
        x.setMeetingUrl(video.createRoom());
        x.setStatus(ConsultationStatus.SCHEDULED);
        consultations.saveAndFlush(x);
        cases.progress(caseRows.findById(x.getCaseId()).orElseThrow(), CaseStatus.CONSULTATION_SCHEDULED, null);
        TreatmentInquiry inquiry = inquiries.findForUpdate(x.getInquiryId()).orElseThrow();
        if (inquiry.getFirstConsultationAt() == null) {
            inquiry.setFirstConsultationAt(chosen.getStartsAt());
        }
        Doctor doctor = doctors.findById(x.getDoctorId()).orElseThrow();
        PatientProfile patient = patient(x.getPatientId());
        journey.advance(me, patient, JourneyStage.DOCTOR_CONSULTATION, "Consultation booked with " + doctor.getFullName());
        audit.record(me, "CONSULTATION_SCHEDULED", "consultation", id, x.getPatientId(), inquiry.getReference() + " at " + chosen.getStartsAt());
        User user = patient.getUser();
        notifications.notify(user, NotificationType.CONSULTATION_SCHEDULED, "/patient/consultations", doctor.getFullName(), Zones.format(chosen.getStartsAt(), user.zone(), user.locale()));
        staff(x).forEach((person, link) -> notifications.notify(person, NotificationType.STAFF_SLOT_SELECTED, link, inquiry.getReference(), Zones.format(chosen.getStartsAt(), person.zone(), person.locale())));
        return view(me, id);
    }

    @Override
    @Transactional
    public ConsultationView requestOtherTimes(AuthUser me, UUID id, String message) {
        Consultation x = lockOwn(me, id);
        States.require(x.getStatus(), ConsultationStatus.PROPOSED, ConsultationStatus.SCHEDULED);
        end(x, "The patient asked for other times: " + message.trim(), true);
        reopenCase(x);
        audit.record(me, "CONSULTATION_TIMES_REFUSED", "consultation", id, x.getPatientId(), message.trim());
        staff(x).forEach((person, link) -> notifications.notify(person, NotificationType.STAFF_CASE_ANSWER, link, "The patient", reference(x), "The patient asks for another time: " + message.trim()));
        return view(me, id);
    }

    @Override
    @Transactional
    public ConsultationView reschedule(AuthUser me, UUID id, UUID slotId, String reason) {
        Consultation x = consultations.findForUpdate(id).orElseThrow(() -> ApiException.notFound("The consultation"));
        requireParty(me, x);
        States.require(x.getStatus(), ConsultationStatus.SCHEDULED);
        ConsultationSlot next = slots.findForUpdate(Set.of(slotId)).stream().filter(s -> isFree(s, x.getDoctorId())).findFirst()
                .orElseThrow(() -> ApiException.conflict("SLOT_UNAVAILABLE", "This time is no longer free. Reload the calendar and choose again."));
        // The doctor has no time then, so nobody else can book the old slot either
        List<ConsultationSlot> old = slots.findByConsultationForUpdate(id);
        old.stream().filter(s -> s.getStatus() == SlotStatus.BOOKED).forEach(s -> s.setStatus(SlotStatus.CANCELLED));
        next.setStatus(SlotStatus.BOOKED);
        next.setConsultationId(id);
        slots.saveAllAndFlush(old);
        slots.saveAndFlush(next);
        TreatmentInquiry inquiry = inquiries.findForUpdate(x.getInquiryId()).orElseThrow();
        if (x.getScheduledStart().equals(inquiry.getFirstConsultationAt())) {
            inquiry.setFirstConsultationAt(next.getStartsAt());
        }
        String change = Zones.format(x.getScheduledStart(), ZoneOffset.UTC, Locale.ENGLISH) + " -> " + Zones.format(next.getStartsAt(), ZoneOffset.UTC, Locale.ENGLISH);
        x.setScheduledStart(next.getStartsAt());
        x.setScheduledEnd(next.getEndsAt());
        // A link that somebody kept from before opens an empty room
        x.setMeetingUrl(video.createRoom());
        x.setReminderDaySentAt(null);
        x.setReminderHourSentAt(null);
        consultations.saveAndFlush(x);
        audit.record(me, "CONSULTATION_RESCHEDULED", "consultation", id, x.getPatientId(), inquiry.getReference() + ": " + change + ". " + reason.trim());
        User patient = patient(x.getPatientId()).getUser();
        notifications.notify(patient, NotificationType.CONSULTATION_RESCHEDULED, "/patient/consultations", doctors.findById(x.getDoctorId()).orElseThrow().getFullName(), Zones.format(next.getStartsAt(), patient.zone(), patient.locale()));
        staff(x).forEach((person, link) -> {
            if (!person.getId().equals(me.id())) {
                notifications.notify(person, NotificationType.STAFF_CASE_ANSWER, link, me.fullName(), inquiry.getReference(), "The consultation moved to " + Zones.format(next.getStartsAt(), person.zone(), person.locale()) + ": " + reason.trim());
            }
        });
        return view(me, id);
    }

    @Override
    @Transactional
    public ConsultationView cancel(AuthUser me, UUID id, String reason) {
        Consultation x = consultations.findForUpdate(id).orElseThrow(() -> ApiException.notFound("The consultation"));
        requireParty(me, x);
        States.require(x.getStatus(), ConsultationStatus.PROPOSED, ConsultationStatus.SCHEDULED);
        boolean byProvider = me.is(RoleCode.DOCTOR) || me.is(RoleCode.HOSPITAL_ADMIN);
        end(x, reason.trim(), !byProvider);
        reopenCase(x);
        audit.record(me, "CONSULTATION_CANCELLED", "consultation", id, x.getPatientId(), reason.trim());
        String doctor = doctors.findById(x.getDoctorId()).orElseThrow().getFullName();
        if (!me.is(RoleCode.PATIENT)) {
            notifications.notify(patient(x.getPatientId()).getUser(), NotificationType.CONSULTATION_CANCELLED, "/patient/consultations", doctor);
        }
        staff(x).forEach((person, link) -> {
            if (!person.getId().equals(me.id())) {
                notifications.notify(person, NotificationType.STAFF_CASE_ANSWER, link, me.is(RoleCode.PATIENT) ? "The patient" : me.fullName(), reference(x), "The consultation was cancelled: " + reason.trim());
            }
        });
        return view(me, id);
    }

    private void end(Consultation x, String reason, boolean slotStaysFree) {
        List<ConsultationSlot> own = slots.findByConsultationForUpdate(x.getId());
        own.stream().filter(s -> s.getStatus() == SlotStatus.OFFERED || s.getStatus() == SlotStatus.BOOKED).forEach(s -> {
            if (slotStaysFree || s.getStatus() == SlotStatus.OFFERED) {
                release(s);
            } else {
                s.setStatus(SlotStatus.CANCELLED);
            }
        });
        slots.saveAllAndFlush(own);
        x.setStatus(ConsultationStatus.CANCELLED);
        x.setCancelReason(reason.length() > 500 ? reason.substring(0, 500) : reason);
        x.setMeetingUrl(null);
        consultations.saveAndFlush(x);
    }

    private static void release(ConsultationSlot s) {
        s.setStatus(SlotStatus.AVAILABLE);
        s.setConsultationId(null);
    }

    /** The hospital can offer new times. A case that already had an assessment keeps it. */
    private void reopenCase(Consultation x) {
        InquiryHospital c = caseRows.findById(x.getCaseId()).orElseThrow();
        if (c.getStatus() == CaseStatus.CONSULTATION_PROPOSED || c.getStatus() == CaseStatus.CONSULTATION_SCHEDULED) {
            cases.progress(c, assessments.findByCase(c.getId()).isEmpty() ? CaseStatus.ACCEPTED : CaseStatus.CONSULTED, null);
        }
    }

    @EventListener
    @Transactional
    public void onCaseEnded(CaseEnded event) {
        consultations.findByCaseIdAndStatusIn(event.caseId(), List.of(ConsultationStatus.PROPOSED, ConsultationStatus.SCHEDULED)).forEach(x -> {
            boolean booked = x.getStatus() == ConsultationStatus.SCHEDULED;
            end(x, event.reason(), true);
            if (booked) {
                staff(x).forEach((person, link) -> notifications.notify(person, NotificationType.STAFF_CASE_ANSWER, link, "CareVoyage", reference(x), "The consultation was cancelled: " + event.reason()));
                notifications.notify(patient(x.getPatientId()).getUser(), NotificationType.CONSULTATION_CANCELLED, "/patient/consultations", doctors.findById(x.getDoctorId()).orElseThrow().getFullName());
            }
        });
    }

    @Override
    @Transactional
    public JoinLink join(AuthUser me, UUID id) {
        Consultation x = consultations.findById(id).filter(c -> (me.is(RoleCode.PATIENT) && c.getPatientId().equals(me.patientId())) || (me.is(RoleCode.DOCTOR) && c.getDoctorId().equals(me.doctorId())))
                .orElseThrow(() -> ApiException.forbidden("Only the patient and the doctor can join this consultation."));
        States.require(x.getStatus(), ConsultationStatus.SCHEDULED, ConsultationStatus.IN_PROGRESS);
        Instant now = clock.instant();
        Instant closes = x.getScheduledEnd().plus(OPEN_AFTER_END);
        if (now.isBefore(opens(x.getScheduledStart()))) {
            throw ApiException.conflict("TOO_EARLY", "The meeting link is released " + settings.number("consultation.join_early_minutes") + " minutes before the start.");
        }
        if (now.isAfter(closes)) {
            throw ApiException.conflict("TOO_LATE", "This consultation is over.");
        }
        if (me.is(RoleCode.DOCTOR) && !policy.hasSharingConsent(x.getInquiryId(), x.getHospitalId())) {
            throw ApiException.forbidden("The patient has withdrawn the permission to share this case.").withCode("CONSENT_WITHDRAWN");
        }
        audit.record(me, "CONSULTATION_JOINED", "consultation", id, x.getPatientId(), me.role() + " opened the meeting link");
        return new JoinLink(video.joinUrl(x.getMeetingUrl(), me.fullName(), me.is(RoleCode.DOCTOR), closes), closes);
    }

    private Instant opens(Instant start) {
        return start.minus(Duration.ofMinutes(settings.number("consultation.join_early_minutes").longValue()));
    }

    @Override
    @Transactional
    public ConsultationView start(AuthUser me, UUID id) {
        Consultation x = lockDoctor(me, id);
        States.require(x.getStatus(), ConsultationStatus.SCHEDULED);
        if (clock.instant().isBefore(opens(x.getScheduledStart()))) {
            throw ApiException.conflict("TOO_EARLY", "The consultation cannot start yet.");
        }
        x.setStatus(ConsultationStatus.IN_PROGRESS);
        x.setStartedAt(clock.instant());
        consultations.saveAndFlush(x);
        audit.record(me, "CONSULTATION_STARTED", "consultation", id, x.getPatientId(), reference(x));
        return view(me, id);
    }

    @Override
    @Transactional
    public ConsultationView complete(AuthUser me, UUID id) {
        Consultation x = lockDoctor(me, id);
        States.require(x.getStatus(), ConsultationStatus.IN_PROGRESS);
        finish(x);
        audit.record(me, "CONSULTATION_COMPLETED", "consultation", id, x.getPatientId(), reference(x));
        return view(me, id);
    }

    private void finish(Consultation x) {
        if (x.getStatus() != ConsultationStatus.COMPLETED) {
            x.setStatus(ConsultationStatus.COMPLETED);
            x.setCompletedAt(clock.instant());
            x.setMeetingUrl(null);
            consultations.saveAndFlush(x);
        }
    }

    @Override
    @Transactional
    public ConsultationView noShow(AuthUser me, UUID id) {
        Consultation x = lockDoctor(me, id);
        States.require(x.getStatus(), ConsultationStatus.SCHEDULED, ConsultationStatus.IN_PROGRESS);
        if (clock.instant().isBefore(x.getScheduledStart().plus(Duration.ofMinutes(10)))) {
            throw ApiException.conflict("TOO_EARLY", "Wait at least ten minutes before you mark the patient as absent.");
        }
        x.setStatus(ConsultationStatus.NO_SHOW);
        x.setMeetingUrl(null);
        consultations.saveAndFlush(x);
        reopenCase(x);
        audit.record(me, "CONSULTATION_NO_SHOW", "consultation", id, x.getPatientId(), reference(x));
        notifications.notifyAll(careTeam.responsibleFor(x.getPatientId()), NotificationType.STAFF_CASE_ANSWER, "/coordinator/inquiries/" + x.getInquiryId(), me.fullName(), reference(x), "The patient did not join the consultation. Please call them.");
        return view(me, id);
    }

    @Override
    @Transactional
    public ConsultationView assess(AuthUser me, UUID id, AssessmentRequest r) {
        Consultation x = lockDoctor(me, id);
        InquiryHospital c = cases.requireActive(me, x.getCaseId());
        States.require(x.getStatus(), ConsultationStatus.IN_PROGRESS, ConsultationStatus.COMPLETED);
        if (r.outcome() == AssessmentOutcome.SUITABLE && (r.estimatedStayDays() == null || r.estimatedRecoveryDays() == null)) {
            throw ApiException.badRequest("STAY_REQUIRED", "Estimate the hospital stay and the recovery time, so that the quotation can be prepared.");
        }
        Optional<TreatmentAssessment> existing = assessments.findByConsultationId(id);
        if (existing.isPresent() && jdbc.sql("SELECT EXISTS (SELECT 1 FROM quotations WHERE case_id = :case AND status IN ('SENT', 'ACCEPTED'))").param("case", x.getCaseId()).query(Boolean.class).single()) {
            throw ApiException.conflict("ASSESSMENT_LOCKED", "A quotation is based on this assessment. Withdraw the quotation before you change it.");
        }
        TreatmentAssessment a = existing.orElseGet(TreatmentAssessment::new);
        a.setConsultationId(id);
        a.setInquiryId(x.getInquiryId());
        a.setPatientId(x.getPatientId());
        a.setDoctorId(x.getDoctorId());
        a.setOutcome(r.outcome());
        a.setClinicalSummary(r.clinicalSummary().trim());
        a.setProposedPlan(r.proposedPlan().trim());
        a.setRequiredTests(StringUtils.hasText(r.requiredTests()) ? r.requiredTests().trim() : null);
        a.setFollowUpInstructions(StringUtils.hasText(r.followUpInstructions()) ? r.followUpInstructions().trim() : null);
        a.setEstimatedStayDays(r.estimatedStayDays());
        a.setEstimatedRecoveryDays(r.estimatedRecoveryDays());
        a.setTourismClearance(r.tourismClearance());
        a.setIssuedAt(clock.instant());
        assessments.saveAndFlush(a);
        finish(x);
        if (c.getStatus() == CaseStatus.CONSULTATION_SCHEDULED) {
            cases.progress(c, CaseStatus.CONSULTED, null);
        }
        audit.record(me, existing.isPresent() ? "ASSESSMENT_AMENDED" : "ASSESSMENT_ISSUED", "treatment_assessment", a.getId(), x.getPatientId(), reference(x) + ": " + States.label(r.outcome()));
        if (r.outcome() == AssessmentOutcome.SUITABLE) {
            journey.advance(me, patient(x.getPatientId()), JourneyStage.TREATMENT_QUOTATION, "Assessment by " + me.fullName() + " is finished");
        }
        notifications.notify(patient(x.getPatientId()).getUser(), NotificationType.ASSESSMENT_READY, "/patient/consultations", me.fullName());
        notifications.notifyAll(users.findHospitalStaff(x.getHospitalId()), NotificationType.STAFF_CASE_ANSWER, "/hospital/cases/" + x.getCaseId(), me.fullName(), reference(x), "The assessment is finished: " + States.label(r.outcome()) + ".");
        return view(me, id);
    }

    private Consultation lockOwn(AuthUser me, UUID id) {
        return consultations.findForUpdate(id).filter(c -> c.getPatientId().equals(me.patientId())).orElseThrow(() -> ApiException.notFound("The consultation"));
    }

    private Consultation lockDoctor(AuthUser me, UUID id) {
        return consultations.findForUpdate(id).filter(c -> c.getDoctorId().equals(me.doctorId())).orElseThrow(() -> ApiException.notFound("The consultation"));
    }

    private void requireParty(AuthUser me, Consultation x) {
        boolean allowed = switch (me.role()) {
            case PATIENT, AGENCY_COORDINATOR, SUPER_ADMIN -> policy.canAccessPatient(me, x.getPatientId());
            case HOSPITAL_ADMIN -> x.getHospitalId().equals(me.hospitalId());
            case DOCTOR -> x.getDoctorId().equals(me.doctorId());
            case TRAVEL_PARTNER -> false;
        };
        if (!allowed) {
            throw ApiException.notFound("The consultation");
        }
    }

    /** Doctor, hospital desk and coordinator with the page each of them needs. */
    private Map<User, String> staff(Consultation x) {
        Map<User, String> people = new LinkedHashMap<>();
        UUID doctorUser = doctors.findById(x.getDoctorId()).orElseThrow().getUserId();
        if (doctorUser != null) {
            users.findById(doctorUser).ifPresent(u -> people.put(u, "/doctor/consultations"));
        }
        users.findHospitalStaff(x.getHospitalId()).forEach(u -> people.put(u, "/hospital/cases/" + x.getCaseId()));
        careTeam.coordinatorOf(x.getPatientId()).ifPresent(u -> people.put(u, "/coordinator/inquiries/" + x.getInquiryId()));
        return people;
    }

    private String reference(Consultation x) {
        return inquiries.findById(x.getInquiryId()).map(TreatmentInquiry::getReference).orElseThrow();
    }

    private PatientProfile patient(UUID id) {
        return patients.findDetailed(id).orElseThrow(() -> ApiException.notFound("The patient"));
    }

    private ConsultationView view(AuthUser viewer, UUID id) {
        return enrich(viewer, jdbc.sql(SELECT + FROM + " WHERE c.id = :id").param("id", id).query(ConsultationServiceImpl::row).list()).getFirst();
    }

    /** Adds offered times, the join window and the assessment. */
    private List<ConsultationView> enrich(AuthUser viewer, List<ConsultationView> rows) {
        if (rows.isEmpty()) {
            return rows;
        }
        List<UUID> ids = rows.stream().map(ConsultationView::id).toList();
        Map<UUID, List<SlotView>> offers = slots.findByConsultationIdInAndStatusOrderByStartsAt(ids, SlotStatus.OFFERED).stream()
                .collect(Collectors.groupingBy(ConsultationSlot::getConsultationId, Collectors.mapping(SlotView::of, Collectors.toList())));
        Map<UUID, TreatmentAssessment> found = assessments.findByConsultationIdIn(ids).stream().collect(Collectors.toMap(TreatmentAssessment::getConsultationId, a -> a));
        boolean agency = viewer.isAdmin() || viewer.is(RoleCode.AGENCY_COORDINATOR);
        boolean provider = viewer.is(RoleCode.DOCTOR) || viewer.is(RoleCode.HOSPITAL_ADMIN);
        Instant now = clock.instant();
        return rows.stream().map(c -> {
            boolean consent = !provider || policy.hasSharingConsent(c.inquiryId(), hospitalOf(c.id()));
            Instant from = c.scheduledStart() == null ? null : opens(c.scheduledStart());
            boolean open = (c.status() == ConsultationStatus.SCHEDULED || c.status() == ConsultationStatus.IN_PROGRESS) && !now.isBefore(from) && now.isBefore(c.scheduledEnd().plus(OPEN_AFTER_END));
            TreatmentAssessment a = consent ? found.get(c.id()) : null;
            AssessmentView assessment = a == null ? null : new AssessmentView(a.getOutcome(), agency ? null : a.getClinicalSummary(), agency ? null : a.getProposedPlan(),
                    agency ? null : a.getRequiredTests(), agency ? null : a.getFollowUpInstructions(), a.getEstimatedStayDays(), a.getEstimatedRecoveryDays(), a.isTourismClearance(), a.getIssuedAt());
            return new ConsultationView(c.id(), c.caseId(), c.inquiryId(), c.reference(), c.treatmentName(), c.treatmentSlug(), c.patientId(), consent ? c.patientName() : "Permission withdrawn",
                    c.hospitalName(), c.hospitalSlug(), c.doctorId(), c.doctorName(), c.status(), c.language(), c.interpreterRequired(), c.noteToPatient(), c.feeInr(), c.scheduledStart(), c.scheduledEnd(), from, open,
                    c.cancelReason(), offers.getOrDefault(c.id(), List.of()), assessment);
        }).toList();
    }

    private UUID hospitalOf(UUID consultationId) {
        return consultations.findById(consultationId).orElseThrow().getHospitalId();
    }

    private static ConsultationView row(ResultSet rs, int n) throws SQLException {
        return new ConsultationView(Rows.uuid(rs, "id"), Rows.uuid(rs, "case_id"), Rows.uuid(rs, "inquiry_id"), rs.getString("reference"), rs.getString("treatment_name"),
                rs.getString("treatment_slug"), Rows.uuid(rs, "patient_id"), rs.getString("patient_name"), rs.getString("hospital_name"), rs.getString("hospital_slug"), Rows.uuid(rs, "doctor_id"),
                rs.getString("doctor_name"), Rows.enumeration(rs, "status", ConsultationStatus.class), rs.getString("language"), rs.getBoolean("interpreter_required"),
                rs.getString("note_to_patient"), rs.getBigDecimal("fee_inr"), Rows.instant(rs, "scheduled_start"), Rows.instant(rs, "scheduled_end"), null, false,
                rs.getString("cancel_reason"), List.of(), null);
    }

    /** Offers nobody answered in time are closed, so that the hospital can propose new ones. */
    @Transactional
    public int expireUnansweredOffers() {
        List<UUID> expired = jdbc.sql("""
                        SELECT c.id FROM consultations c WHERE c.status = 'PROPOSED' AND NOT EXISTS (
                            SELECT 1 FROM consultation_slots s WHERE s.consultation_id = c.id AND s.status = 'OFFERED' AND s.starts_at > now())""").query(UUID.class).list();
        expired.forEach(id -> {
            Consultation x = consultations.findForUpdate(id).orElseThrow();
            end(x, "All offered times have passed", true);
            reopenCase(x);
            notifications.notifyAll(users.findHospitalStaff(x.getHospitalId()), NotificationType.STAFF_CASE_ANSWER, "/hospital/cases/" + x.getCaseId(), "CareVoyage", reference(x), "The offered consultation times have passed without an answer. Please offer new ones.");
        });
        return expired.size();
    }
}
