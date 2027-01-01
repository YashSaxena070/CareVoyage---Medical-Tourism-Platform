package com.carevoyage.quotation.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.pdf.PdfFile;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.Money;
import com.carevoyage.common.util.ReferenceGenerator;
import com.carevoyage.common.util.States;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.consultation.entity.AssessmentOutcome;
import com.carevoyage.consultation.entity.TreatmentAssessment;
import com.carevoyage.consultation.repository.TreatmentAssessmentRepository;
import com.carevoyage.coordinator.service.CareTeam;
import com.carevoyage.doctor.entity.Doctor;
import com.carevoyage.doctor.repository.DoctorRepository;
import com.carevoyage.hospital.entity.Hospital;
import com.carevoyage.hospital.repository.HospitalRepository;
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
import com.carevoyage.pricing.dto.PricingDtos.RateView;
import com.carevoyage.pricing.service.ExchangeRateService;
import com.carevoyage.quotation.dto.QuotationDtos.ComparisonCell;
import com.carevoyage.quotation.dto.QuotationDtos.ComparisonLine;
import com.carevoyage.quotation.dto.QuotationDtos.QuotationComparison;
import com.carevoyage.quotation.dto.QuotationDtos.QuotationItemRequest;
import com.carevoyage.quotation.dto.QuotationDtos.QuotationLine;
import com.carevoyage.quotation.dto.QuotationDtos.QuotationRequest;
import com.carevoyage.quotation.dto.QuotationDtos.QuotationView;
import com.carevoyage.quotation.dto.QuotationDtos.RateSnapshot;
import com.carevoyage.quotation.entity.ChargeCategory;
import com.carevoyage.quotation.entity.Quotation;
import com.carevoyage.quotation.entity.QuotationItem;
import com.carevoyage.quotation.entity.QuotationStatus;
import com.carevoyage.quotation.repository.QuotationRepository;
import com.carevoyage.treatment.entity.Treatment;
import com.carevoyage.treatment.repository.TreatmentRepository;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class QuotationServiceImpl implements QuotationService {
    private final QuotationRepository quotations;
    private final TreatmentAssessmentRepository assessments;
    private final CaseService cases;
    private final InquiryHospitalRepository caseRows;
    private final TreatmentInquiryRepository inquiries;
    private final TreatmentRepository treatments;
    private final HospitalRepository hospitals;
    private final DoctorRepository doctors;
    private final PatientProfileRepository patients;
    private final ExchangeRateService rates;
    private final ReferenceGenerator references;
    private final JourneyService journey;
    private final NotificationService notifications;
    private final UserRepository users;
    private final CareTeam careTeam;
    private final AccessPolicy policy;
    private final AuditService audit;
    private final ApplicationEventPublisher events;
    private final QuotationPdf pdf;
    private final PagedQuery paged;
    private final Clock clock;

    @Override
    @Transactional
    public QuotationView create(AuthUser me, QuotationRequest r) {
        InquiryHospital c = cases.requireActive(me, r.caseId());
        States.require(c.getStatus(), CaseStatus.CONSULTED, CaseStatus.QUOTED);
        if (latestAssessment(c.getId()).getOutcome() == AssessmentOutcome.NOT_SUITABLE) {
            throw ApiException.conflict("NOT_SUITABLE", "The doctor found this treatment not suitable for the patient, so it cannot be quoted.");
        }
        Quotation q = new Quotation();
        q.setReference(references.quotation());
        q.setCaseId(c.getId());
        q.setInquiryId(c.getInquiryId());
        q.setPatientId(inquiries.findById(c.getInquiryId()).orElseThrow().getPatientId());
        q.setHospitalId(c.getHospitalId());
        q.setDoctorId(c.getDoctorId());
        q.setCreatedBy(me.id());
        apply(q, r);
        audit.record(me, "QUOTATION_DRAFTED", "quotation", q.getId(), q.getPatientId(), q.getReference() + ", " + Money.inr(q.getTotalInr()));
        return view(q);
    }

    private TreatmentAssessment latestAssessment(UUID caseId) {
        return assessments.findByCase(caseId).stream().findFirst()
                .orElseThrow(() -> ApiException.conflict("ASSESSMENT_REQUIRED", "A quotation needs the doctor's assessment first."));
    }

    @Override
    @Transactional
    public QuotationView update(AuthUser me, UUID id, QuotationRequest r) {
        Quotation q = lockOfHospital(me, id);
        States.require(q.getStatus(), QuotationStatus.DRAFT);
        cases.requireActive(me, q.getCaseId());
        apply(q, r);
        audit.record(me, "QUOTATION_CHANGED", "quotation", id, q.getPatientId(), q.getReference() + ", " + Money.inr(q.getTotalInr()));
        return view(q);
    }

    private void requireValidity(LocalDate until) {
        if (until.isAfter(LocalDate.now(clock).plusDays(180))) {
            throw ApiException.badRequest("INVALID_DATE", "A quotation can be valid for at most 180 days.");
        }
    }

    private void apply(Quotation q, QuotationRequest r) {
        requireValidity(r.validUntil());
        q.setTitle(r.title().trim());
        q.setEstimatedStayDays(r.estimatedStayDays());
        q.setEstimatedRecoveryDays(r.estimatedRecoveryDays());
        q.setExclusions(new ArrayList<>(r.exclusions().stream().map(String::trim).toList()));
        q.setTerms(r.terms().trim());
        q.setValidUntil(r.validUntil());
        q.getItems().clear();
        BigDecimal total = BigDecimal.ZERO;
        int position = 0;
        for (QuotationItemRequest line : r.items()) {
            QuotationItem item = new QuotationItem();
            item.setQuotation(q);
            item.setCategory(line.category());
            item.setDescription(line.description().trim());
            item.setQuantity(line.quantity());
            item.setUnitAmountInr(Money.rounded(line.unitAmountInr()));
            item.setAmountInr(Money.rounded(line.unitAmountInr().multiply(BigDecimal.valueOf(line.quantity()))));
            item.setEstimate(line.estimate() || line.category().isAlwaysEstimate());
            item.setSortOrder(position++);
            q.getItems().add(item);
            total = total.add(item.getAmountInr());
        }
        if (total.signum() == 0) {
            throw ApiException.badRequest("EMPTY_QUOTATION", "The total must be greater than zero.");
        }
        q.setTotalInr(total);
        quotations.saveAndFlush(q);
    }

    @Override
    @Transactional
    public void deleteDraft(AuthUser me, UUID id) {
        Quotation q = lockOfHospital(me, id);
        States.require(q.getStatus(), QuotationStatus.DRAFT);
        quotations.delete(q);
        audit.record(me, "QUOTATION_DRAFT_DELETED", "quotation", id, q.getPatientId(), q.getReference());
    }

    @Override
    @Transactional
    public QuotationView send(AuthUser me, UUID id) {
        Quotation q = lockOfHospital(me, id);
        States.require(q.getStatus(), QuotationStatus.DRAFT);
        InquiryHospital c = cases.requireActive(me, q.getCaseId());
        States.require(c.getStatus(), CaseStatus.CONSULTED, CaseStatus.QUOTED);
        if (latestAssessment(c.getId()).getOutcome() == AssessmentOutcome.NOT_SUITABLE) {
            throw ApiException.conflict("NOT_SUITABLE", "The doctor found this treatment not suitable for the patient, so it cannot be quoted.");
        }
        if (!q.getValidUntil().isAfter(LocalDate.now(clock))) {
            throw ApiException.badRequest("INVALID_DATE", "The validity date has passed. Choose a later one.");
        }
        PatientProfile patient = patient(q.getPatientId());
        RateView rate = rates.latest(patient.getPreferredCurrency());
        q.setDisplayCurrency(rate.currency());
        q.setExchangeRate(rate.rate());
        q.setExchangeRateProvider(rate.provider());
        q.setExchangeRateAt(rate.fetchedAt());
        q.setSentAt(clock.instant());
        q.setStatus(QuotationStatus.SENT);
        // A new version replaces the one the patient has
        quotations.findByCaseIdAndStatusIn(q.getCaseId(), List.of(QuotationStatus.SENT)).stream().filter(x -> !x.getId().equals(id)).forEach(old -> {
            old.setStatus(QuotationStatus.WITHDRAWN);
            old.setResponseNote("Replaced by " + q.getReference());
        });
        quotations.saveAndFlush(q);
        cases.progress(c, CaseStatus.QUOTED, InquiryStatus.QUOTED);
        String hospital = hospitals.findById(q.getHospitalId()).orElseThrow().getName();
        journey.advance(me, patient, JourneyStage.QUOTATION_APPROVAL, "Quotation from " + hospital);
        audit.record(me, "QUOTATION_SENT", "quotation", id, q.getPatientId(), q.getReference() + ", " + Money.inr(q.getTotalInr()));
        notifications.notify(patient.getUser(), NotificationType.QUOTATION_RECEIVED, "/patient/quotations", hospital);
        doctorUser(q).ifPresent(u -> notifications.notify(u, NotificationType.STAFF_QUOTATION_TO_CONFIRM, "/doctor/quotations", q.getReference()));
        return view(q);
    }

    @Override
    @Transactional
    public QuotationView confirm(AuthUser me, UUID id) {
        Quotation q = me.is(RoleCode.DOCTOR)
                ? quotations.findForUpdate(id).filter(x -> Objects.equals(x.getDoctorId(), me.doctorId()) && x.getStatus() != QuotationStatus.DRAFT).orElseThrow(() -> ApiException.notFound("The quotation"))
                : lockOfHospital(me, id);
        States.require(q.getStatus(), QuotationStatus.SENT);
        cases.requireActive(me, q.getCaseId());
        boolean wasProvisional = q.isProvisional();
        if (me.is(RoleCode.DOCTOR)) {
            if (latestAssessment(q.getCaseId()).getOutcome() != AssessmentOutcome.SUITABLE) {
                throw ApiException.conflict("ASSESSMENT_OPEN", "Your assessment asks for further tests. Record the result before you confirm the quotation.");
            }
            q.setDoctorConfirmedAt(clock.instant());
            q.setDoctorConfirmedBy(me.id());
        } else {
            q.setHospitalConfirmedAt(clock.instant());
            q.setHospitalConfirmedBy(me.id());
        }
        quotations.saveAndFlush(q);
        audit.record(me, me.is(RoleCode.DOCTOR) ? "QUOTATION_CONFIRMED_BY_DOCTOR" : "QUOTATION_CONFIRMED_BY_HOSPITAL", "quotation", id, q.getPatientId(), q.getReference());
        if (wasProvisional && !q.isProvisional()) {
            notifications.notify(patient(q.getPatientId()).getUser(), NotificationType.QUOTATION_CONFIRMED, "/patient/quotations", q.getReference());
        }
        return view(q);
    }

    @Override
    @Transactional
    public QuotationView changeValidity(AuthUser me, UUID id, LocalDate validUntil) {
        Quotation q = lockOfHospital(me, id);
        States.require(q.getStatus(), QuotationStatus.SENT);
        cases.requireActive(me, q.getCaseId());
        requireValidity(validUntil);
        audit.record(me, "QUOTATION_VALIDITY_CHANGED", "quotation", id, q.getPatientId(), q.getReference() + ": " + q.getValidUntil() + " -> " + validUntil);
        q.setValidUntil(validUntil);
        quotations.saveAndFlush(q);
        notifications.notify(patient(q.getPatientId()).getUser(), NotificationType.QUOTATION_VALIDITY_CHANGED, "/patient/quotations", q.getReference());
        return view(q);
    }

    @Override
    @Transactional
    public QuotationView withdraw(AuthUser me, UUID id, String reason) {
        Quotation q = lockOfHospital(me, id);
        States.require(q.getStatus(), QuotationStatus.SENT);
        close(q, QuotationStatus.WITHDRAWN, reason.trim());
        reopenIfNothingOpen(q);
        audit.record(me, "QUOTATION_WITHDRAWN", "quotation", id, q.getPatientId(), q.getReference() + ": " + reason.trim());
        notifyAgency(q, "was withdrawn by the hospital");
        return view(q);
    }

    private void close(Quotation q, QuotationStatus status, String note) {
        q.setStatus(status);
        q.setResponseNote(note.length() > 600 ? note.substring(0, 600) : note);
        quotations.saveAndFlush(q);
    }

    /** Without an open quotation the hospital has to act again. */
    private void reopenIfNothingOpen(Quotation q) {
        InquiryHospital c = caseRows.findById(q.getCaseId()).orElseThrow();
        if (c.getStatus() == CaseStatus.QUOTED && quotations.findByCaseIdAndStatusIn(c.getId(), List.of(QuotationStatus.SENT)).isEmpty()) {
            cases.progress(c, CaseStatus.CONSULTED, null);
        }
        TreatmentInquiry i = inquiries.findForUpdate(q.getInquiryId()).orElseThrow();
        if (i.getStatus() == InquiryStatus.QUOTED && quotations.findByInquiryIdAndStatusInOrderByTotalInr(i.getId(), List.of(QuotationStatus.SENT)).isEmpty()) {
            i.setStatus(InquiryStatus.CONSULTATION);
            inquiries.saveAndFlush(i);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<QuotationView> search(AuthUser me, QuotationStatus status, UUID caseId, UUID patientId, int page, int size) {
        SqlFilter filter = new SqlFilter().and("q.status = :status", "status", status).and("q.case_id = :case", "case", caseId).and("q.patient_id = :patient", "patient", patientId);
        switch (me.role()) {
            case PATIENT -> filter.and("q.status <> 'DRAFT' AND q.patient_id = :own").param("own", me.patientId());
            case HOSPITAL_ADMIN -> filter.and("q.hospital_id = :own").param("own", me.hospitalId());
            case DOCTOR -> filter.and("q.status <> 'DRAFT' AND q.doctor_id = :own").param("own", me.doctorId());
            case AGENCY_COORDINATOR -> filter.and("""
                    q.status <> 'DRAFT' AND EXISTS (SELECT 1 FROM patient_assignments a WHERE a.patient_id = q.patient_id
                    AND a.ended_at IS NULL AND a.coordinator_id = :own)""").param("own", me.coordinatorId());
            case SUPER_ADMIN -> {
            }
            case TRAVEL_PARTNER -> filter.and("false");
        }
        PageResponse<UUID> ids = paged.run("SELECT q.id", " FROM quotations q", filter, "COALESCE(q.sent_at, q.created_at) DESC", page, size, (rs, n) -> Rows.uuid(rs, "id"));
        List<QuotationView> items = ids.items().stream().map(x -> view(quotations.findById(x).orElseThrow())).map(v -> restrict(me, v)).toList();
        return new PageResponse<>(items, ids.page(), ids.size(), ids.totalItems(), ids.totalPages());
    }

    @Override
    @Transactional(readOnly = true)
    public QuotationView detail(AuthUser user, UUID id) {
        return restrict(user, view(requireReadable(user, id)));
    }

    /** Providers lose the name as well when the patient withdraws consent. */
    private QuotationView restrict(AuthUser user, QuotationView v) {
        boolean provider = user.is(RoleCode.HOSPITAL_ADMIN) || user.is(RoleCode.DOCTOR);
        if (!provider || policy.hasSharingConsent(v.inquiryId(), quotations.findById(v.id()).orElseThrow().getHospitalId())) {
            return v;
        }
        return new QuotationView(v.id(), v.reference(), v.caseId(), v.inquiryId(), v.inquiryReference(), v.treatmentName(), v.treatmentSlug(), v.patientId(), "Permission withdrawn", null,
                v.hospitalName(), v.hospitalSlug(), v.hospitalCity(), v.doctorName(), v.status(), v.provisional(), v.title(), v.totalInr(), v.total(), v.rate(), v.estimatedStayDays(), v.estimatedRecoveryDays(),
                v.exclusions(), v.terms(), v.validUntil(), v.hospitalConfirmedAt(), v.doctorConfirmedAt(), v.sentAt(), v.respondedAt(), v.responseNote(), v.createdAt(), v.items());
    }

    private Quotation requireReadable(AuthUser user, UUID id) {
        return quotations.findById(id).filter(q -> switch (user.role()) {
            case PATIENT -> q.getStatus() != QuotationStatus.DRAFT && q.getPatientId().equals(user.patientId());
            case HOSPITAL_ADMIN -> q.getHospitalId().equals(user.hospitalId());
            case DOCTOR -> q.getStatus() != QuotationStatus.DRAFT && Objects.equals(q.getDoctorId(), user.doctorId());
            case AGENCY_COORDINATOR -> q.getStatus() != QuotationStatus.DRAFT && policy.canAccessPatient(user, q.getPatientId());
            case SUPER_ADMIN -> true;
            case TRAVEL_PARTNER -> false;
        }).orElseThrow(() -> ApiException.notFound("The quotation"));
    }

    @Override
    @Transactional(readOnly = true)
    public QuotationComparison compare(AuthUser me, UUID inquiryId) {
        TreatmentInquiry inquiry = inquiries.findById(inquiryId).filter(i -> policy.canAccessPatient(me, i.getPatientId())).orElseThrow(() -> ApiException.notFound("The inquiry"));
        List<QuotationView> offers = quotations.findByInquiryIdAndStatusInOrderByTotalInr(inquiry.getId(), List.of(QuotationStatus.SENT, QuotationStatus.ACCEPTED)).stream().map(this::view).toList();
        List<ComparisonLine> lines = Arrays.stream(ChargeCategory.values()).map(category -> new ComparisonLine(category, category.getLabel(), offers.stream().map(offer -> {
            List<QuotationLine> matching = offer.items().stream().filter(i -> i.category() == category).toList();
            BigDecimal sum = matching.stream().map(QuotationLine::amountInr).reduce(BigDecimal.ZERO, BigDecimal::add);
            return new ComparisonCell(!matching.isEmpty(), sum, convert(sum, offer.rate()), matching.stream().anyMatch(QuotationLine::estimate));
        }).toList())).filter(line -> line.cells().stream().anyMatch(ComparisonCell::included)).toList();
        return new QuotationComparison(inquiryId, offers, lines);
    }

    @Override
    @Transactional
    public QuotationView accept(AuthUser me, UUID id) {
        // The inquiry row is locked first, so two acceptances cannot both succeed
        Quotation found = quotations.findById(id).filter(x -> x.getPatientId().equals(me.patientId()) && x.getStatus() != QuotationStatus.DRAFT).orElseThrow(() -> ApiException.notFound("The quotation"));
        TreatmentInquiry inquiry = inquiries.findForUpdate(found.getInquiryId()).orElseThrow();
        Quotation q = quotations.findForUpdate(id).orElseThrow();
        States.require(q.getStatus(), QuotationStatus.SENT);
        if (inquiry.getStatus().ordinal() >= InquiryStatus.ACCEPTED.ordinal()) {
            throw ApiException.conflict("ALREADY_DECIDED", "You already chose a hospital for this inquiry.");
        }
        if (q.isProvisional()) {
            throw ApiException.conflict("STILL_PROVISIONAL", "This quotation is provisional. You can accept it after the hospital and the doctor have confirmed it.");
        }
        if (q.getValidUntil().isBefore(LocalDate.now(clock))) {
            throw ApiException.conflict("QUOTATION_EXPIRED", "This quotation has expired. Ask your coordinator for a new one.");
        }
        q.setStatus(QuotationStatus.ACCEPTED);
        q.setRespondedAt(clock.instant());
        quotations.saveAndFlush(q);
        cases.progress(caseRows.findById(q.getCaseId()).orElseThrow(), CaseStatus.SELECTED, InquiryStatus.ACCEPTED);
        caseRows.findByInquiryIdOrderByCreatedAt(q.getInquiryId()).stream().filter(c -> !c.getId().equals(q.getCaseId()) && c.getStatus().canStillEnd()).forEach(c -> {
            boolean known = c.getForwardedAt() != null;
            cases.progress(c, CaseStatus.NOT_SELECTED, null);
            events.publishEvent(new CaseEnded(c.getId(), "The patient chose another hospital"));
            if (known) {
                notifications.notifyAll(users.findHospitalStaff(c.getHospitalId()), NotificationType.STAFF_QUOTATION_ANSWER, "/hospital/cases/" + c.getId(), inquiry.getReference(), "was closed because the patient chose another hospital");
            }
        });
        String hospital = hospitals.findById(q.getHospitalId()).orElseThrow().getName();
        journey.advance(me, patient(q.getPatientId()), JourneyStage.PAYMENT, "You chose " + hospital);
        audit.record(me, "QUOTATION_ACCEPTED", "quotation", id, q.getPatientId(), q.getReference() + ", " + Money.inr(q.getTotalInr()));
        notifyHospital(q, "was accepted");
        notifyAgency(q, "was accepted by the patient");
        events.publishEvent(new QuotationAccepted(id, q.getReference(), q.getPatientId(), q.getHospitalId(), q.getTotalInr()));
        return view(q);
    }

    @Override
    @Transactional
    public QuotationView decline(AuthUser me, UUID id, String reason) {
        Quotation q = quotations.findForUpdate(id).filter(x -> x.getPatientId().equals(me.patientId()) && x.getStatus() != QuotationStatus.DRAFT).orElseThrow(() -> ApiException.notFound("The quotation"));
        States.require(q.getStatus(), QuotationStatus.SENT);
        q.setRespondedAt(clock.instant());
        close(q, QuotationStatus.DECLINED, reason.trim());
        reopenIfNothingOpen(q);
        audit.record(me, "QUOTATION_DECLINED", "quotation", id, q.getPatientId(), q.getReference() + ": " + reason.trim());
        notifyHospital(q, "was declined: " + reason.trim());
        notifyAgency(q, "was declined by the patient: " + reason.trim());
        return view(q);
    }

    @EventListener
    @Transactional
    public void onCaseEnded(CaseEnded event) {
        quotations.findByCaseIdAndStatusIn(event.caseId(), List.of(QuotationStatus.DRAFT, QuotationStatus.SENT)).forEach(q -> {
            if (q.getStatus() == QuotationStatus.DRAFT) {
                quotations.delete(q);
            } else {
                close(q, QuotationStatus.WITHDRAWN, event.reason());
            }
        });
    }

    @Transactional
    public int expire() {
        List<Quotation> old = quotations.findByStatusAndValidUntilBefore(QuotationStatus.SENT, LocalDate.now(clock));
        old.forEach(q -> {
            close(q, QuotationStatus.EXPIRED, "The validity period ended");
            reopenIfNothingOpen(q);
            audit.record(null, "QUOTATION_EXPIRED", "quotation", q.getId(), q.getPatientId(), q.getReference());
            notifyHospital(q, "expired without an answer");
            notifyAgency(q, "expired without an answer");
        });
        return old.size();
    }

    @Override
    @Transactional
    public PdfFile pdf(AuthUser user, UUID id) {
        QuotationView v = restrict(user, view(requireReadable(user, id)));
        audit.record(user, "QUOTATION_DOWNLOADED", "quotation", id, v.patientId(), v.reference());
        return new PdfFile(v.reference() + ".pdf", pdf.render(v));
    }

    private Quotation lockOfHospital(AuthUser me, UUID id) {
        return quotations.findForUpdate(id).filter(q -> me.isAdmin() || q.getHospitalId().equals(me.hospitalId())).orElseThrow(() -> ApiException.notFound("The quotation"));
    }

    private Optional<User> doctorUser(Quotation q) {
        return Optional.ofNullable(q.getDoctorId()).flatMap(doctors::findById).map(Doctor::getUserId).flatMap(users::findById);
    }

    private void notifyHospital(Quotation q, String answer) {
        notifications.notifyAll(users.findHospitalStaff(q.getHospitalId()), NotificationType.STAFF_QUOTATION_ANSWER, "/hospital/quotations", q.getReference(), answer);
    }

    private void notifyAgency(Quotation q, String answer) {
        notifications.notifyAll(careTeam.responsibleFor(q.getPatientId()), NotificationType.STAFF_QUOTATION_ANSWER, "/coordinator/inquiries/" + q.getInquiryId(), q.getReference(), answer);
    }

    private PatientProfile patient(UUID id) {
        return patients.findDetailed(id).orElseThrow(() -> ApiException.notFound("The patient"));
    }

    private QuotationView view(Quotation q) {
        PatientProfile patient = patient(q.getPatientId());
        Hospital hospital = hospitals.findById(q.getHospitalId()).orElseThrow();
        TreatmentInquiry inquiry = inquiries.findById(q.getInquiryId()).orElseThrow();
        String doctor = Optional.ofNullable(q.getDoctorId()).flatMap(doctors::findById).map(Doctor::getFullName).orElse(null);
        RateSnapshot rate = q.getExchangeRate() == null ? null : new RateSnapshot(q.getDisplayCurrency(), q.getExchangeRate(), q.getExchangeRateProvider(), q.getExchangeRateAt());
        List<QuotationLine> lines = q.getItems().stream().map(i -> new QuotationLine(i.getCategory(), i.getCategory().getLabel(), i.getDescription(), i.getQuantity(),
                i.getUnitAmountInr(), i.getAmountInr(), convert(i.getAmountInr(), rate), i.isEstimate())).toList();
        Treatment treatment = treatments.findById(inquiry.getTreatmentId()).orElseThrow();
        return new QuotationView(q.getId(), q.getReference(), q.getCaseId(), q.getInquiryId(), inquiry.getReference(), treatment.getName(), treatment.getSlug(),
                patient.getId(), patient.getUser().getFullName(), patient.getPatientNumber(), hospital.getName(), hospital.getSlug(), hospital.getCity(), doctor, q.getStatus(), q.isProvisional(),
                q.getTitle(), q.getTotalInr(), convert(q.getTotalInr(), rate), rate, q.getEstimatedStayDays(), q.getEstimatedRecoveryDays(), List.copyOf(q.getExclusions()), q.getTerms(),
                q.getValidUntil(), q.getHospitalConfirmedAt(), q.getDoctorConfirmedAt(), q.getSentAt(), q.getRespondedAt(), q.getResponseNote(), q.getCreatedAt(), lines);
    }

    private static BigDecimal convert(BigDecimal inr, RateSnapshot rate) {
        return rate == null ? null : Money.rounded(inr.multiply(rate.rate()));
    }
}
