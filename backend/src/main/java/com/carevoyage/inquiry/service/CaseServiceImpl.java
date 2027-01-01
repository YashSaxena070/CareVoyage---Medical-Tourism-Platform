package com.carevoyage.inquiry.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.States;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.consent.service.ConsentService;
import com.carevoyage.coordinator.service.CareTeam;
import com.carevoyage.doctor.entity.Doctor;
import com.carevoyage.doctor.repository.DoctorRepository;
import com.carevoyage.hospital.entity.Hospital;
import com.carevoyage.hospital.entity.ProfileStatus;
import com.carevoyage.hospital.repository.HospitalRepository;
import com.carevoyage.inquiry.dto.InquiryDtos.CaseDetail;
import com.carevoyage.inquiry.dto.InquiryDtos.CaseRow;
import com.carevoyage.inquiry.entity.CaseStatus;
import com.carevoyage.inquiry.entity.InquiryHospital;
import com.carevoyage.inquiry.entity.InquiryStatus;
import com.carevoyage.inquiry.entity.TreatmentInquiry;
import com.carevoyage.inquiry.repository.InquiryHospitalRepository;
import com.carevoyage.inquiry.repository.TreatmentInquiryRepository;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DocumentView;
import com.carevoyage.medicaldocument.entity.DocumentType;
import com.carevoyage.medicaldocument.service.DocumentService;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.patient.service.JourneyService;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.Period;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CaseServiceImpl implements CaseService {
    private static final String CONSENT = """
            EXISTS (SELECT 1 FROM patient_consents pc WHERE pc.inquiry_id = ih.inquiry_id AND pc.hospital_id = ih.hospital_id
                    AND pc.consent_type = 'MEDICAL_DATA_SHARING' AND pc.revoked_at IS NULL)""";
    private static final String SELECT = """
            SELECT ih.*, ti.reference, ti.preferred_date, ti.preferred_language, ti.patient_id, t.name AS treatment_name, u.full_name AS patient_name, c.name AS country_name,
                   pp.patient_number, pp.date_of_birth, d.full_name AS doctor_name,\s""" + CONSENT + " AS consent_active";
    private static final String FROM = """
             FROM inquiry_hospitals ih JOIN treatment_inquiries ti ON ti.id = ih.inquiry_id JOIN treatments t ON t.id = ti.treatment_id
            JOIN patient_profiles pp ON pp.id = ti.patient_id JOIN users u ON u.id = pp.user_id JOIN countries c ON c.id = pp.country_id
            LEFT JOIN doctors d ON d.id = ih.doctor_id""";

    private final InquiryHospitalRepository cases;
    private final TreatmentInquiryRepository inquiries;
    private final PatientProfileRepository patients;
    private final HospitalRepository hospitals;
    private final DoctorRepository doctors;
    private final DocumentService documents;
    private final JourneyService journey;
    private final NotificationService notifications;
    private final UserRepository users;
    private final CareTeam careTeam;
    private final AccessPolicy policy;
    private final AuditService audit;
    private final ApplicationEventPublisher events;
    private final PagedQuery paged;
    private final JdbcClient jdbc;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CaseRow> search(AuthUser me, CaseStatus status, String q, int page, int size) {
        SqlFilter filter = new SqlFilter().and("ih.forwarded_at IS NOT NULL AND ih.hospital_id = :hospital").param("hospital", me.hospitalId())
                .and("ih.status = :status", "status", status).and("(ti.reference ILIKE '%' || :q || '%' OR t.name ILIKE '%' || :q || '%' OR (" + CONSENT + " AND u.full_name ILIKE '%' || :q || '%'))", "q", q);
        if (me.is(RoleCode.DOCTOR)) {
            filter.and("ih.doctor_id = :doctor").param("doctor", me.doctorId());
        }
        return paged.run(SELECT, FROM, filter, "ih.forwarded_at DESC", page, size, CaseServiceImpl::row);
    }

    @Override
    @Transactional
    public CaseDetail detail(AuthUser me, UUID caseId) {
        InquiryHospital c = require(me, caseId);
        TreatmentInquiry i = inquiries.findById(c.getInquiryId()).orElseThrow();
        return jdbc.sql(SELECT + FROM + " WHERE ih.id = :id").param("id", caseId).query((rs, n) -> {
            CaseRow row = row(rs, n);
            boolean readable = row.consentActive() && c.getStatus().isActive();
            if (readable) {
                audit.record(me, "CASE_OPENED", "inquiry_hospital", caseId, i.getPatientId(), i.getReference());
            }
            LocalDate born = Rows.date(rs, "date_of_birth");
            return new CaseDetail(row, readable ? rs.getString("patient_number") : null, readable ? Period.between(born, LocalDate.now(clock)).getYears() : null,
                    readable ? i.getMedicalHistory() : null, readable ? documents.ofInquiry(i.getId(), true) : List.of(), c.getRespondedAt(), c.getDeclineReason(),
                    c.getAdmittedAt(), c.getTreatmentStartedAt(), c.getDischargedAt());
        }).single();
    }

    @Override
    @Transactional
    public CaseDetail accept(AuthUser me, UUID caseId, UUID doctorId) {
        InquiryHospital c = requireActive(me, caseId);
        States.require(c.getStatus(), CaseStatus.FORWARDED, CaseStatus.ACCEPTED);
        Doctor doctor = doctors.findByIdAndHospitalId(doctorId, me.hospitalId()).filter(d -> d.getStatus() == ProfileStatus.VERIFIED)
                .orElseThrow(() -> ApiException.badRequest("DOCTOR_NOT_VERIFIED", "Choose a verified doctor of your hospital."));
        c.setDoctorId(doctorId);
        c.setRespondedAt(clock.instant());
        c.setStatus(CaseStatus.ACCEPTED);
        cases.saveAndFlush(c);
        String reference = reference(c);
        audit.record(me, "CASE_ACCEPTED", "inquiry_hospital", caseId, patientId(c), reference + ", assigned to " + doctor.getFullName());
        if (doctor.getUserId() != null) {
            users.findById(doctor.getUserId()).ifPresent(u -> notifications.notify(u, NotificationType.STAFF_CASE_FORWARDED, "/doctor/cases/" + caseId, reference));
        }
        answerAgency(c, "The case was accepted. " + doctor.getFullName() + " will review it.");
        return detail(me, caseId);
    }

    @Override
    @Transactional
    public CaseDetail decline(AuthUser me, UUID caseId, String reason) {
        InquiryHospital c = require(me, caseId);
        States.require(c.getStatus(), CaseStatus.FORWARDED, CaseStatus.ACCEPTED, CaseStatus.CONSULTATION_PROPOSED, CaseStatus.CONSULTATION_SCHEDULED, CaseStatus.CONSULTED);
        c.setStatus(CaseStatus.DECLINED);
        c.setDeclineReason(reason.trim());
        c.setRespondedAt(clock.instant());
        cases.saveAndFlush(c);
        events.publishEvent(new CaseEnded(caseId, "The hospital declined the case"));
        TreatmentInquiry i = inquiries.findForUpdate(c.getInquiryId()).orElseThrow();
        if (cases.findByInquiryIdOrderByCreatedAt(i.getId()).stream().noneMatch(x -> x.getStatus().isActive())) {
            i.setStatus(InquiryStatus.SUBMITTED);
            inquiries.saveAndFlush(i);
        }
        audit.record(me, "CASE_DECLINED", "inquiry_hospital", caseId, i.getPatientId(), i.getReference() + ": " + reason.trim());
        notifications.notify(patient(i.getPatientId()).getUser(), NotificationType.HOSPITAL_DECLINED, "/patient/inquiries/" + i.getId(), hospitalName(c));
        answerAgency(c, "The hospital declined: " + reason.trim());
        return detail(me, caseId);
    }

    @Override
    @Transactional
    public CaseDetail admit(AuthUser me, UUID caseId) {
        InquiryHospital c = requireActive(me, caseId);
        States.require(c.getStatus(), CaseStatus.SELECTED);
        c.setAdmittedAt(clock.instant());
        progress(c, CaseStatus.ADMITTED, InquiryStatus.IN_TREATMENT);
        journey.advance(me, patient(patientId(c)), JourneyStage.HOSPITAL_ADMISSION, "Admitted to " + hospitalName(c));
        audit.record(me, "PATIENT_ADMITTED", "inquiry_hospital", caseId, patientId(c), reference(c));
        answerAgency(c, "The patient was admitted.");
        return detail(me, caseId);
    }

    @Override
    @Transactional
    public CaseDetail startTreatment(AuthUser me, UUID caseId) {
        InquiryHospital c = requireActive(me, caseId);
        States.require(c.getStatus(), CaseStatus.ADMITTED);
        if (c.getTreatmentStartedAt() != null) {
            throw ApiException.conflict("TREATMENT_STARTED", "The start of the treatment is already recorded.");
        }
        c.setTreatmentStartedAt(clock.instant());
        cases.saveAndFlush(c);
        journey.advance(me, patient(patientId(c)), JourneyStage.TREATMENT, "Treatment started at " + hospitalName(c));
        audit.record(me, "TREATMENT_STARTED", "inquiry_hospital", caseId, patientId(c), reference(c));
        answerAgency(c, "The treatment has started.");
        return detail(me, caseId);
    }

    @Override
    @Transactional
    public CaseDetail discharge(AuthUser me, UUID caseId) {
        InquiryHospital c = requireActive(me, caseId);
        States.require(c.getStatus(), CaseStatus.ADMITTED);
        boolean summary = jdbc.sql("""
                        SELECT EXISTS (SELECT 1 FROM inquiry_documents i JOIN medical_documents d ON d.id = i.document_id
                        WHERE i.inquiry_id = :inquiry AND d.category = 'DISCHARGE' AND d.deleted_at IS NULL)""").param("inquiry", c.getInquiryId()).query(Boolean.class).single();
        if (!summary) {
            throw ApiException.conflict("DISCHARGE_SUMMARY_REQUIRED", "Upload the discharge summary first, so that the patient leaves with complete papers.");
        }
        c.setDischargedAt(clock.instant());
        progress(c, CaseStatus.DISCHARGED, InquiryStatus.COMPLETED);
        PatientProfile patient = patient(patientId(c));
        journey.advance(me, patient, JourneyStage.DISCHARGE, "Discharged from " + hospitalName(c));
        audit.record(me, "PATIENT_DISCHARGED", "inquiry_hospital", caseId, patient.getId(), reference(c));
        notifications.notify(patient.getUser(), NotificationType.DISCHARGE_READY, "/patient/documents", hospitalName(c));
        answerAgency(c, "The patient was discharged.");
        return detail(me, caseId);
    }

    @Override
    @Transactional
    public DocumentView addDocument(AuthUser me, UUID caseId, DocumentType type, LocalDate reportDate, String filename, byte[] content) {
        InquiryHospital c = requireActive(me, caseId);
        if (type != DocumentType.DISCHARGE_SUMMARY && type != DocumentType.TREATMENT_RECORD && type != DocumentType.FOLLOW_UP_DOCUMENT) {
            throw ApiException.badRequest("TYPE_NOT_ALLOWED", "Upload a discharge summary, a treatment record or a follow-up document.");
        }
        States.require(c.getStatus(), CaseStatus.ADMITTED, CaseStatus.DISCHARGED);
        DocumentView view = documents.upload(me, patientId(c), type, reportDate, filename, content);
        jdbc.sql("INSERT INTO inquiry_documents (inquiry_id, document_id) VALUES (:inquiry, :document)").param("inquiry", c.getInquiryId()).param("document", view.id()).update();
        if (c.getStatus() == CaseStatus.DISCHARGED) {
            notifications.notify(patient(patientId(c)).getUser(), NotificationType.DISCHARGE_READY, "/patient/documents", hospitalName(c));
        }
        return view;
    }

    @Override
    @Transactional
    public InquiryHospital requireActive(AuthUser me, UUID caseId) {
        InquiryHospital c = require(me, caseId);
        if (!me.isAdmin() && !policy.hasSharingConsent(c.getInquiryId(), c.getHospitalId())) {
            throw ApiException.forbidden("The patient has withdrawn the permission to share this case.").withCode("CONSENT_WITHDRAWN");
        }
        if (!c.getStatus().isActive()) {
            throw ApiException.conflict("CASE_ENDED", "This case is no longer active.");
        }
        return c;
    }

    private InquiryHospital require(AuthUser me, UUID caseId) {
        return cases.findById(caseId).filter(c -> me.isAdmin() || (c.getForwardedAt() != null && c.getHospitalId().equals(me.hospitalId())
                && (!me.is(RoleCode.DOCTOR) || Objects.equals(c.getDoctorId(), me.doctorId())))).orElseThrow(() -> ApiException.notFound("The case"));
    }

    @Override
    @Transactional
    public void progress(InquiryHospital c, CaseStatus status, InquiryStatus inquiryStatus) {
        c.setStatus(status);
        cases.saveAndFlush(c);
        if (inquiryStatus != null) {
            TreatmentInquiry i = inquiries.findForUpdate(c.getInquiryId()).orElseThrow();
            if (inquiryStatus.ordinal() > i.getStatus().ordinal() && !i.getStatus().isFinished()) {
                i.setStatus(inquiryStatus);
                inquiries.saveAndFlush(i);
            }
        }
    }

    /** Access ends the moment consent is withdrawn. The case itself is closed here so that nobody keeps working on it. */
    @EventListener
    @Transactional
    public void onConsentRevoked(ConsentService.SharingConsentRevoked event) {
        cases.findByInquiryIdAndHospitalId(event.inquiryId(), event.hospitalId()).filter(c -> c.getStatus().canStillEnd()).ifPresent(c -> {
            c.setStatus(CaseStatus.WITHDRAWN);
            cases.saveAndFlush(c);
            events.publishEvent(new CaseEnded(c.getId(), "The patient withdrew the permission to share the case"));
            answerAgency(c, "The patient withdrew the permission to share the case.");
        });
    }

    private void answerAgency(InquiryHospital c, String text) {
        notifications.notifyAll(careTeam.responsibleFor(patientId(c)), NotificationType.STAFF_CASE_ANSWER, "/coordinator/inquiries/" + c.getInquiryId(), hospitalName(c), reference(c), text);
    }

    private String hospitalName(InquiryHospital c) {
        return hospitals.findById(c.getHospitalId()).map(Hospital::getName).orElseThrow();
    }

    private String reference(InquiryHospital c) {
        return inquiries.findById(c.getInquiryId()).map(TreatmentInquiry::getReference).orElseThrow();
    }

    private UUID patientId(InquiryHospital c) {
        return inquiries.findById(c.getInquiryId()).map(TreatmentInquiry::getPatientId).orElseThrow();
    }

    private PatientProfile patient(UUID id) {
        return patients.findDetailed(id).orElseThrow(() -> ApiException.notFound("The patient"));
    }

    private static CaseRow row(ResultSet rs, int n) throws SQLException {
        boolean consent = rs.getBoolean("consent_active");
        return new CaseRow(Rows.uuid(rs, "id"), Rows.uuid(rs, "inquiry_id"), rs.getString("reference"), rs.getString("treatment_name"),
                consent ? rs.getString("patient_name") : "Permission withdrawn", rs.getString("country_name"), Rows.enumeration(rs, "status", CaseStatus.class),
                Rows.uuid(rs, "doctor_id"), rs.getString("doctor_name"), Rows.instant(rs, "forwarded_at"), Rows.date(rs, "preferred_date"),
                rs.getString("preferred_language"), consent);
    }
}
