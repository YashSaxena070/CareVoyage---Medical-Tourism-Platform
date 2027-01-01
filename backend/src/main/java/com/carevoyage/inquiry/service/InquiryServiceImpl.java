package com.carevoyage.inquiry.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.ReferenceGenerator;
import com.carevoyage.common.util.States;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.consent.service.ConsentService;
import com.carevoyage.coordinator.service.CareTeam;
import com.carevoyage.hospital.entity.Hospital;
import com.carevoyage.hospital.entity.ProfileStatus;
import com.carevoyage.hospital.repository.HospitalRepository;
import com.carevoyage.inquiry.dto.InquiryDtos.InquiryCaseView;
import com.carevoyage.inquiry.dto.InquiryDtos.InquiryDetail;
import com.carevoyage.inquiry.dto.InquiryDtos.InquiryRequest;
import com.carevoyage.inquiry.dto.InquiryDtos.InquirySummary;
import com.carevoyage.inquiry.dto.InquiryDtos.MissingDocumentsRequest;
import com.carevoyage.inquiry.dto.InquiryDtos.ProposeHospitalsRequest;
import com.carevoyage.inquiry.entity.CaseStatus;
import com.carevoyage.inquiry.entity.InquiryHospital;
import com.carevoyage.inquiry.entity.InquiryStatus;
import com.carevoyage.inquiry.entity.TreatmentInquiry;
import com.carevoyage.inquiry.repository.InquiryHospitalRepository;
import com.carevoyage.inquiry.repository.TreatmentInquiryRepository;
import com.carevoyage.medicaldocument.entity.DocumentReviewStatus;
import com.carevoyage.medicaldocument.service.DocumentService;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.patient.service.JourneyService;
import com.carevoyage.patient.service.PatientNeedsCoordinator;
import com.carevoyage.treatment.entity.Treatment;
import com.carevoyage.treatment.repository.TreatmentRepository;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.repository.UserRepository;
import com.carevoyage.verification.entity.VerificationStatus;

import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class InquiryServiceImpl implements InquiryService {
    private static final int MAX_OPEN = 5;
    private static final String SELECT = """
            SELECT ti.id, ti.reference, ti.status, ti.created_at, ti.updated_at, ti.patient_id, t.name AS treatment_name, t.slug AS treatment_slug,
                   pp.patient_number, pp.verification_status, u.full_name AS patient_name, c.name AS country_name,
                   (SELECT cu.full_name FROM patient_assignments pa JOIN coordinators co ON co.id = pa.coordinator_id JOIN users cu ON cu.id = co.user_id
                    WHERE pa.patient_id = pp.id AND pa.ended_at IS NULL) AS coordinator_name,
                   (SELECT count(*) FROM inquiry_hospitals ih WHERE ih.inquiry_id = ti.id AND ih.status <> 'WITHDRAWN') AS hospital_count""";
    private static final String FROM = """
             FROM treatment_inquiries ti JOIN treatments t ON t.id = ti.treatment_id JOIN patient_profiles pp ON pp.id = ti.patient_id
            JOIN users u ON u.id = pp.user_id JOIN countries c ON c.id = pp.country_id""";

    private final TreatmentInquiryRepository inquiries;
    private final InquiryHospitalRepository cases;
    private final PatientProfileRepository patients;
    private final TreatmentRepository treatments;
    private final HospitalRepository hospitals;
    private final DocumentService documents;
    private final ConsentService consents;
    private final JourneyService journey;
    private final ReferenceGenerator references;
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
    @Transactional
    public InquiryDetail create(AuthUser me, InquiryRequest r) {
        if (inquiries.countOpen(me.patientId()) >= MAX_OPEN) {
            throw ApiException.conflict("TOO_MANY_INQUIRIES", "You already have " + MAX_OPEN + " open inquiries. Close one before you start another.");
        }
        Treatment treatment = treatments.findBySlugAndPublishedTrue(r.treatmentSlug()).orElseThrow(() -> ApiException.badRequest("UNKNOWN_TREATMENT", "Choose a treatment from the list."));
        TreatmentInquiry i = new TreatmentInquiry();
        i.setReference(references.inquiry());
        i.setPatientId(me.patientId());
        i.setTreatmentId(treatment.getId());
        i.setStatus(InquiryStatus.SUBMITTED);
        i.setMedicalHistory(r.medicalHistory().trim());
        if (StringUtils.hasText(r.preferredHospitalSlug())) {
            i.setPreferredHospitalId(hospitals.findBySlug(r.preferredHospitalSlug()).filter(h -> h.getStatus() == ProfileStatus.VERIFIED)
                    .orElseThrow(() -> ApiException.badRequest("UNKNOWN_HOSPITAL", "Choose a hospital from the list.")).getId());
        }
        i.setPreferredCity(StringUtils.hasText(r.preferredCity()) ? r.preferredCity().trim() : null);
        i.setPreferredDate(r.preferredDate());
        i.setPreferredLanguage(r.preferredLanguage());
        inquiries.saveAndFlush(i);
        attach(i, r.documentIds());
        PatientProfile patient = patient(i);
        audit.record(me, "INQUIRY_CREATED", "treatment_inquiry", i.getId(), i.getPatientId(), i.getReference() + ", " + treatment.getName());
        journey.inquiryReceived(me, patient, "New inquiry " + i.getReference());
        events.publishEvent(new PatientNeedsCoordinator(patient.getId(), "New inquiry " + i.getReference()));
        notifications.notify(patient.getUser(), NotificationType.INQUIRY_RECEIVED, "/patient/inquiries/" + i.getId(), i.getReference());
        notifyAgency(i, NotificationType.STAFF_INQUIRY_SUBMITTED, i.getReference());
        return detail(me, i.getId());
    }

    private void attach(TreatmentInquiry i, List<UUID> documentIds) {
        if (documentIds.isEmpty()) {
            return;
        }
        // Identity documents never travel with an inquiry
        long usable = jdbc.sql("SELECT count(*) FROM medical_documents WHERE id IN (:ids) AND patient_id = :patient AND deleted_at IS NULL AND category = 'MEDICAL' AND review_status <> 'REJECTED'")
                .param("ids", documentIds).param("patient", i.getPatientId()).query(Long.class).single();
        if (usable != Set.copyOf(documentIds).size()) {
            throw ApiException.badRequest("INVALID_DOCUMENT", "Choose medical documents from your own list. Identity documents and documents that were not accepted cannot be part of an inquiry.");
        }
        jdbc.sql("INSERT INTO inquiry_documents (inquiry_id, document_id) SELECT :inquiry, id FROM medical_documents WHERE id IN (:ids) ON CONFLICT DO NOTHING")
                .param("inquiry", i.getId()).param("ids", documentIds).update();
    }

    @Override
    @Transactional(readOnly = true)
    public List<InquirySummary> ofPatient(UUID patientId) {
        return jdbc.sql(SELECT + FROM + " WHERE ti.patient_id = :id ORDER BY ti.created_at DESC").param("id", patientId).query(InquiryServiceImpl::summary).list();
    }

    @Override
    @Transactional(readOnly = true)
    public InquiryDetail detail(AuthUser user, UUID inquiryId) {
        TreatmentInquiry i = requireReadable(user, inquiryId);
        InquirySummary summary = jdbc.sql(SELECT + FROM + " WHERE ti.id = :id").param("id", inquiryId).query(InquiryServiceImpl::summary).single();
        List<InquiryCaseView> caseViews = jdbc.sql("""
                        SELECT ih.*, h.slug, h.name, h.city, d.full_name AS doctor_name,
                               EXISTS (SELECT 1 FROM patient_consents pc WHERE pc.inquiry_id = ih.inquiry_id AND pc.hospital_id = ih.hospital_id
                                       AND pc.consent_type = 'MEDICAL_DATA_SHARING' AND pc.revoked_at IS NULL) AS consent_active
                        FROM inquiry_hospitals ih JOIN hospitals h ON h.id = ih.hospital_id LEFT JOIN doctors d ON d.id = ih.doctor_id
                        WHERE ih.inquiry_id = :id ORDER BY ih.created_at""").param("id", inquiryId)
                .query((rs, n) -> new InquiryCaseView(Rows.uuid(rs, "id"), Rows.uuid(rs, "hospital_id"), rs.getString("slug"), rs.getString("name"), rs.getString("city"),
                        Rows.enumeration(rs, "status", CaseStatus.class), rs.getString("doctor_name"), Rows.instant(rs, "forwarded_at"), Rows.instant(rs, "responded_at"),
                        rs.getString("decline_reason"), rs.getBoolean("consent_active"), Rows.instant(rs, "admitted_at"), Rows.instant(rs, "discharged_at"))).list();
        String preferred = i.getPreferredHospitalId() == null ? null : hospitals.findById(i.getPreferredHospitalId()).map(Hospital::getName).orElse(null);
        return new InquiryDetail(summary, i.getMedicalHistory(), preferred, i.getPreferredCity(), i.getPreferredDate(), i.getPreferredLanguage(),
                i.getMissingDocuments(), i.getAgencyMessage(), i.getClosedReason(), documents.ofInquiry(inquiryId, false), caseViews);
    }

    private TreatmentInquiry requireReadable(AuthUser user, UUID id) {
        TreatmentInquiry i = inquiries.findById(id).orElseThrow(() -> ApiException.notFound("The inquiry"));
        if (!policy.canAccessPatient(user, i.getPatientId())) {
            throw user.is(RoleCode.PATIENT) ? ApiException.notFound("The inquiry") : ApiException.forbidden("This patient is not assigned to you.");
        }
        return i;
    }

    @Override
    @Transactional
    public InquiryDetail addDocuments(AuthUser me, UUID inquiryId, List<UUID> documentIds) {
        TreatmentInquiry i = lock(me, inquiryId);
        // After the discharge, new results still reach the hospital for the follow-up
        if (i.getStatus() != InquiryStatus.COMPLETED) {
            requireOpen(i);
        }
        attach(i, documentIds);
        if (i.getStatus() == InquiryStatus.DOCUMENTS_REQUIRED) {
            i.setStatus(cases.findByInquiryIdOrderByCreatedAt(inquiryId).stream().anyMatch(c -> c.getForwardedAt() != null && c.getStatus().isActive())
                    ? InquiryStatus.WITH_HOSPITAL : InquiryStatus.SUBMITTED);
            i.setMissingDocuments(new ArrayList<>());
            i.setAgencyMessage(null);
            notifyAgency(i, NotificationType.STAFF_INQUIRY_SUBMITTED, i.getReference() + " (documents added)");
        }
        inquiries.saveAndFlush(i);
        audit.record(me, "INQUIRY_DOCUMENTS_ADDED", "treatment_inquiry", i.getId(), i.getPatientId(), documentIds.size() + " document(s) added to " + i.getReference());
        return detail(me, inquiryId);
    }

    @Override
    @Transactional
    public InquiryDetail consent(AuthUser me, UUID inquiryId, List<UUID> hospitalIds) {
        TreatmentInquiry i = lock(me, inquiryId);
        requireOpen(i);
        List<InquiryHospital> proposed = cases.findByInquiryIdOrderByCreatedAt(inquiryId).stream().filter(c -> c.getStatus() == CaseStatus.PROPOSED).toList();
        if (proposed.isEmpty()) {
            throw ApiException.conflict("NOTHING_PROPOSED", "There is no hospital waiting for your permission.");
        }
        Set<UUID> chosen = Set.copyOf(hospitalIds);
        if (!proposed.stream().map(InquiryHospital::getHospitalId).collect(Collectors.toSet()).containsAll(chosen)) {
            throw ApiException.badRequest("UNKNOWN_HOSPITAL", "Choose from the hospitals your coordinator suggested.");
        }
        for (InquiryHospital c : proposed) {
            if (chosen.contains(c.getHospitalId())) {
                consents.grantSharing(me, inquiryId, c.getHospitalId(), hospitals.findById(c.getHospitalId()).map(Hospital::getName).orElseThrow());
                c.setStatus(CaseStatus.CONSENTED);
            } else {
                c.setStatus(CaseStatus.WITHDRAWN);
            }
        }
        cases.saveAllAndFlush(proposed);
        // Hospitals added later must not move an inquiry back that is already further along
        if (i.getStatus() == InquiryStatus.AWAITING_CONSENT) {
            boolean elsewhere = cases.findByInquiryIdOrderByCreatedAt(inquiryId).stream().anyMatch(c -> c.getForwardedAt() != null && c.getStatus().isActive());
            i.setStatus(!chosen.isEmpty() ? InquiryStatus.READY_TO_FORWARD : elsewhere ? InquiryStatus.WITH_HOSPITAL : InquiryStatus.SUBMITTED);
        }
        if (chosen.isEmpty()) {
            notifyAgency(i, NotificationType.STAFF_CASE_ANSWER, "The patient", i.getReference(), "No permission was given for the suggested hospitals. Please contact the patient.");
        } else {
            notifyAgency(i, NotificationType.STAFF_CONSENT_GIVEN, i.getReference());
        }
        i.setAgencyMessage(null);
        inquiries.saveAndFlush(i);
        return detail(me, inquiryId);
    }

    @Override
    @Transactional
    public InquiryDetail cancel(AuthUser me, UUID inquiryId, String reason) {
        TreatmentInquiry i = lock(me, inquiryId);
        end(i, InquiryStatus.CANCELLED, reason, me);
        notifyAgency(i, NotificationType.STAFF_CASE_ANSWER, "The patient", i.getReference(), "The patient cancelled the inquiry: " + reason);
        return detail(me, inquiryId);
    }

    private void end(TreatmentInquiry i, InquiryStatus status, String reason, AuthUser actor) {
        States.require(i.getStatus(), InquiryStatus.SUBMITTED, InquiryStatus.DOCUMENTS_REQUIRED, InquiryStatus.AWAITING_CONSENT, InquiryStatus.READY_TO_FORWARD,
                InquiryStatus.WITH_HOSPITAL, InquiryStatus.CONSULTATION, InquiryStatus.QUOTED, InquiryStatus.ACCEPTED);
        i.setStatus(status);
        i.setClosedReason(reason.trim());
        inquiries.saveAndFlush(i);
        cases.findByInquiryIdOrderByCreatedAt(i.getId()).stream().filter(c -> c.getStatus().canStillEnd()).forEach(c -> {
            c.setStatus(CaseStatus.WITHDRAWN);
            cases.saveAndFlush(c);
            events.publishEvent(new CaseEnded(c.getId(), "The inquiry was closed"));
        });
        audit.record(actor, "INQUIRY_" + status, "treatment_inquiry", i.getId(), i.getPatientId(), i.getReference() + ": " + reason.trim());
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<InquirySummary> search(AuthUser user, InquiryStatus status, String q, UUID patientId, int page, int size) {
        SqlFilter filter = new SqlFilter().and("ti.status = :status", "status", status).and("ti.patient_id = :patient", "patient", patientId)
                .and("(ti.reference ILIKE '%' || :q || '%' OR u.full_name ILIKE '%' || :q || '%' OR t.name ILIKE '%' || :q || '%')", "q", q);
        if (!user.isAdmin()) {
            filter.and("EXISTS (SELECT 1 FROM patient_assignments a WHERE a.patient_id = ti.patient_id AND a.ended_at IS NULL AND a.coordinator_id = :me)").param("me", user.coordinatorId());
        }
        return paged.run(SELECT, FROM, filter, "ti.updated_at DESC", page, size, InquiryServiceImpl::summary);
    }

    @Override
    @Transactional
    public InquiryDetail requestDocuments(AuthUser user, UUID inquiryId, MissingDocumentsRequest r) {
        TreatmentInquiry i = lock(user, inquiryId);
        States.require(i.getStatus(), InquiryStatus.SUBMITTED, InquiryStatus.DOCUMENTS_REQUIRED, InquiryStatus.AWAITING_CONSENT, InquiryStatus.READY_TO_FORWARD, InquiryStatus.WITH_HOSPITAL);
        i.setStatus(InquiryStatus.DOCUMENTS_REQUIRED);
        i.setMissingDocuments(new ArrayList<>(r.missingDocuments()));
        i.setAgencyMessage(r.message().trim());
        inquiries.saveAndFlush(i);
        audit.record(user, "INQUIRY_DOCUMENTS_REQUESTED", "treatment_inquiry", i.getId(), i.getPatientId(), i.getReference() + ": " + String.join(", ", r.missingDocuments()));
        notifications.notify(patient(i).getUser(), NotificationType.DOCUMENTS_REQUIRED, "/patient/inquiries/" + i.getId(), i.getReference());
        return detail(user, inquiryId);
    }

    @Override
    @Transactional
    public InquiryDetail proposeHospitals(AuthUser user, UUID inquiryId, ProposeHospitalsRequest r) {
        TreatmentInquiry i = lock(user, inquiryId);
        States.require(i.getStatus(), InquiryStatus.SUBMITTED, InquiryStatus.AWAITING_CONSENT, InquiryStatus.READY_TO_FORWARD, InquiryStatus.WITH_HOSPITAL,
                InquiryStatus.CONSULTATION, InquiryStatus.QUOTED);
        List<String> names = new ArrayList<>();
        for (UUID hospitalId : Set.copyOf(r.hospitalIds())) {
            Hospital hospital = hospitals.findById(hospitalId).filter(h -> h.getStatus() == ProfileStatus.VERIFIED)
                    .orElseThrow(() -> ApiException.badRequest("HOSPITAL_NOT_VERIFIED", "Only verified hospitals can be suggested."));
            InquiryHospital c = cases.findByInquiryIdAndHospitalId(inquiryId, hospitalId).orElseGet(InquiryHospital::new);
            if (c.getStatus() != null && c.getStatus() != CaseStatus.WITHDRAWN && c.getStatus() != CaseStatus.DECLINED) {
                continue;
            }
            c.setInquiryId(inquiryId);
            c.setHospitalId(hospitalId);
            c.setStatus(CaseStatus.PROPOSED);
            c.setProposedBy(user.id());
            c.setForwardedAt(null);
            c.setDeclineReason(null);
            c.setDoctorId(null);
            cases.saveAndFlush(c);
            names.add(hospital.getName());
        }
        if (names.isEmpty()) {
            throw ApiException.conflict("ALREADY_PROPOSED", "These hospitals are already part of the inquiry.");
        }
        if (i.getStatus() == InquiryStatus.SUBMITTED || i.getStatus() == InquiryStatus.READY_TO_FORWARD || i.getStatus() == InquiryStatus.WITH_HOSPITAL) {
            i.setStatus(InquiryStatus.AWAITING_CONSENT);
        }
        i.setAgencyMessage(StringUtils.hasText(r.message()) ? r.message().trim() : null);
        inquiries.saveAndFlush(i);
        audit.record(user, "INQUIRY_HOSPITALS_PROPOSED", "treatment_inquiry", i.getId(), i.getPatientId(), i.getReference() + ": " + String.join(", ", names));
        notifications.notify(patient(i).getUser(), NotificationType.CONSENT_REQUESTED, "/patient/inquiries/" + i.getId(), i.getReference());
        return detail(user, inquiryId);
    }

    @Override
    @Transactional
    public InquiryDetail forward(AuthUser user, UUID inquiryId) {
        TreatmentInquiry i = lock(user, inquiryId);
        requireOpen(i);
        PatientProfile patient = patient(i);
        if (patient.getVerificationStatus() != VerificationStatus.VERIFIED) {
            throw ApiException.conflict("IDENTITY_NOT_VERIFIED", "Verify the patient's identity before a hospital receives the case.");
        }
        List<InquiryHospital> ready = cases.findByInquiryIdOrderByCreatedAt(inquiryId).stream()
                .filter(c -> c.getStatus() == CaseStatus.CONSENTED && policy.hasSharingConsent(inquiryId, c.getHospitalId())).toList();
        if (ready.isEmpty()) {
            throw ApiException.conflict("CONSENT_MISSING", "The patient has not agreed to share the case with a hospital yet.");
        }
        if (documents.ofInquiry(inquiryId, false).stream().anyMatch(d -> d.reviewStatus() == DocumentReviewStatus.PENDING)) {
            throw ApiException.conflict("DOCUMENTS_NOT_REVIEWED", "Check the documents of this inquiry first. A hospital receives approved documents only.");
        }
        for (InquiryHospital c : ready) {
            Hospital hospital = hospitals.findById(c.getHospitalId()).orElseThrow();
            c.setStatus(CaseStatus.FORWARDED);
            c.setForwardedAt(clock.instant());
            c.setForwardedBy(user.id());
            cases.saveAndFlush(c);
            audit.record(user, "CASE_FORWARDED", "inquiry_hospital", c.getId(), i.getPatientId(), i.getReference() + " to " + hospital.getName());
            notifications.notifyAll(users.findHospitalStaff(hospital.getId()), NotificationType.STAFF_CASE_FORWARDED, "/hospital/cases/" + c.getId(), i.getReference());
            notifications.notify(patient.getUser(), NotificationType.INQUIRY_FORWARDED, "/patient/inquiries/" + i.getId(), hospital.getName());
        }
        if (i.getStatus() == InquiryStatus.READY_TO_FORWARD || i.getStatus() == InquiryStatus.AWAITING_CONSENT || i.getStatus() == InquiryStatus.SUBMITTED) {
            i.setStatus(InquiryStatus.WITH_HOSPITAL);
        }
        inquiries.saveAndFlush(i);
        journey.advance(user, patient, JourneyStage.HOSPITAL_REFERRAL, "Case " + i.getReference() + " sent to " + ready.size() + (ready.size() == 1 ? " hospital" : " hospitals"));
        return detail(user, inquiryId);
    }

    @Override
    @Transactional
    public InquiryDetail close(AuthUser user, UUID inquiryId, String reason) {
        end(lock(user, inquiryId), InquiryStatus.CLOSED, reason, user);
        return detail(user, inquiryId);
    }

    private TreatmentInquiry lock(AuthUser user, UUID id) {
        requireReadable(user, id);
        return inquiries.findForUpdate(id).orElseThrow(() -> ApiException.notFound("The inquiry"));
    }

    private static void requireOpen(TreatmentInquiry i) {
        if (i.getStatus().isFinished()) {
            throw ApiException.conflict("INQUIRY_FINISHED", "This inquiry is already closed.");
        }
    }

    private PatientProfile patient(TreatmentInquiry i) {
        return patients.findDetailed(i.getPatientId()).orElseThrow(() -> ApiException.notFound("The patient"));
    }

    private void notifyAgency(TreatmentInquiry i, NotificationType type, Object... args) {
        notifications.notifyAll(careTeam.responsibleFor(i.getPatientId()), type, "/coordinator/inquiries/" + i.getId(), args);
    }

    private static InquirySummary summary(ResultSet rs, int n) throws SQLException {
        return new InquirySummary(Rows.uuid(rs, "id"), rs.getString("reference"), rs.getString("treatment_name"), rs.getString("treatment_slug"),
                Rows.enumeration(rs, "status", InquiryStatus.class), Rows.instant(rs, "created_at"), Rows.instant(rs, "updated_at"), Rows.uuid(rs, "patient_id"),
                rs.getString("patient_name"), rs.getString("patient_number"), rs.getString("country_name"), Rows.enumeration(rs, "verification_status", VerificationStatus.class),
                rs.getString("coordinator_name"), rs.getInt("hospital_count"));
    }
}
