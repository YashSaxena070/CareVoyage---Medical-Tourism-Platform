package com.carevoyage.patient.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.security.AuthUserLoader;
import com.carevoyage.common.util.ReferenceGenerator;
import com.carevoyage.common.util.Zones;
import com.carevoyage.consent.service.ConsentService;
import com.carevoyage.patient.dto.PatientDtos.NewPatient;
import com.carevoyage.patient.dto.PatientDtos.NextAction;
import com.carevoyage.patient.dto.PatientDtos.PatientDashboard;
import com.carevoyage.patient.dto.PatientDtos.PatientProfileView;
import com.carevoyage.patient.dto.PatientDtos.UpdateProfileRequest;
import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.pricing.entity.Country;
import com.carevoyage.pricing.repository.CountryRepository;
import com.carevoyage.user.entity.User;
import com.carevoyage.verification.entity.VerificationStatus;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PatientServiceImpl implements PatientService {
    private final PatientProfileRepository patients;
    private final CountryRepository countries;
    private final JourneyService journey;
    private final ReferenceGenerator references;
    private final ConsentService consents;
    private final AuditService audit;
    private final AuthUserLoader loader;
    private final JdbcClient jdbc;

    @Override
    @Transactional
    public UUID createProfile(User user, NewPatient details) {
        Country country = country(details.countryCode());
        PatientProfile patient = new PatientProfile();
        patient.setUser(user);
        patient.setPatientNumber(references.patient());
        patient.setCountry(country);
        patient.setPreferredCurrency(country.getCurrencyCode());
        patient.setDateOfBirth(details.dateOfBirth());
        patient.setEmergencyContactName(details.emergencyContactName().trim());
        patient.setEmergencyContactPhone(details.emergencyContactPhone().trim());
        patient.setEmergencyContactRelation(details.emergencyContactRelation().trim());
        patients.saveAndFlush(patient);
        journey.start(patient);
        return patient.getId();
    }

    @Override
    @Transactional
    public void onEmailVerified(UUID userId) {
        patients.findByUserId(userId).ifPresent(p -> journey.advance(null, p, JourneyStage.IDENTITY_VERIFICATION, "Email confirmed"));
    }

    @Override
    @Transactional(readOnly = true)
    public PatientProfileView profile(UUID patientId) {
        return PatientProfileView.of(require(patientId));
    }

    @Override
    @Transactional
    public PatientProfileView updateProfile(AuthUser me, UpdateProfileRequest r) {
        PatientProfile patient = require(me.patientId());
        User user = patient.getUser();
        boolean identityChanged = !user.getFullName().equals(r.fullName().trim()) || !patient.getDateOfBirth().equals(r.dateOfBirth());
        if (identityChanged && patient.getVerificationStatus() == VerificationStatus.VERIFIED) {
            throw ApiException.conflict("IDENTITY_LOCKED", "Your name and date of birth were verified. Ask your coordinator if they need a correction.");
        }
        user.setFullName(r.fullName().trim());
        user.setPhone(r.phone().trim());
        user.setPreferredLanguage(r.preferredLanguage());
        user.setTimeZone(Zones.normalize(r.timeZone()));
        if (user.isWhatsappOptIn() != r.whatsappOptIn()) {
            user.setWhatsappOptIn(r.whatsappOptIn());
            consents.setWhatsApp(me, r.whatsappOptIn());
        }
        patient.setCountry(country(r.countryCode()));
        patient.setCity(r.city());
        patient.setDateOfBirth(r.dateOfBirth());
        patient.setPreferredCurrency(r.preferredCurrency());
        patient.setEmergencyContactName(r.emergencyContactName().trim());
        patient.setEmergencyContactPhone(r.emergencyContactPhone().trim());
        patient.setEmergencyContactRelation(r.emergencyContactRelation().trim());
        audit.record(me, "PROFILE_UPDATED", "patient", patient.getId(), patient.getId(), "Patient updated their profile");
        loader.evict(me.id());
        return PatientProfileView.of(patient);
    }

    @Override
    @Transactional(readOnly = true)
    public PatientDashboard dashboard(AuthUser me) {
        UUID id = me.patientId();
        PatientProfile patient = require(id);
        List<NextAction> actions = new ArrayList<>();
        switch (patient.getVerificationStatus()) {
            case NOT_SUBMITTED -> actions.add(new NextAction("VERIFY_IDENTITY", "Verify your identity",
                    "Upload your passport or national ID and send it for review.", "/patient/verification"));
            case RESUBMISSION_REQUIRED -> actions.add(new NextAction("RESUBMIT_IDENTITY", "Send your documents again",
                    "The verification team needs a correction.", "/patient/verification"));
            case REJECTED -> actions.add(new NextAction("IDENTITY_REJECTED", "Your verification was not accepted",
                    "Read the reason and contact us.", "/patient/verification"));
            default -> {
            }
        }
        int inquiries = count("SELECT count(*) FROM treatment_inquiries WHERE patient_id = :id AND status NOT IN ('COMPLETED','CLOSED','CANCELLED')", id);
        if (inquiries == 0) {
            actions.add(new NextAction("START_INQUIRY", "Tell us about the treatment you need", "Submit an inquiry so that a hospital can review your case.", "/patient/inquiries/new"));
        }
        add(actions, "SELECT id FROM treatment_inquiries WHERE patient_id = :id AND status = 'DOCUMENTS_REQUIRED'", id,
                "ADD_DOCUMENTS", "Add missing documents", "Your coordinator needs more documents for an inquiry.", "/patient/inquiries/");
        add(actions, "SELECT DISTINCT ti.id FROM treatment_inquiries ti JOIN inquiry_hospitals ih ON ih.inquiry_id = ti.id WHERE ti.patient_id = :id AND ih.status = 'PROPOSED'", id,
                "GIVE_CONSENT", "Choose who may see your records", "Hospitals are waiting for your permission to review your case.", "/patient/inquiries/");
        if (count("SELECT count(*) FROM medical_documents d WHERE patient_id = :id AND review_status = 'REJECTED' AND category <> 'IDENTITY' AND deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM medical_documents r WHERE r.replaces_id = d.id)", id) > 0) {
            actions.add(new NextAction("REPLACE_DOCUMENT", "Send a document again", "One of your documents was not accepted. Read why and upload a better version.", "/patient/documents"));
        }
        if (count("SELECT count(*) FROM consultations WHERE patient_id = :id AND status = 'PROPOSED'", id) > 0) {
            actions.add(new NextAction("CHOOSE_SLOT", "Pick a consultation time", "A doctor offered times for a video consultation.", "/patient/consultations"));
        }
        int quotations = count("SELECT count(*) FROM quotations WHERE patient_id = :id AND status = 'SENT' AND valid_until >= CURRENT_DATE", id);
        if (quotations > 0) {
            actions.add(new NextAction("REVIEW_QUOTATION", "Review your quotation", "Compare the costs and accept or decline.", "/patient/quotations"));
        }
        int invoices = count("SELECT count(*) FROM invoices WHERE patient_id = :id AND status IN ('ISSUED','PARTIALLY_PAID')", id);
        if (invoices > 0) {
            actions.add(new NextAction("PAY_INVOICE", "Pay an open invoice", "You have at least one unpaid invoice.", "/patient/invoices"));
        }
        if (count("SELECT count(*) FROM follow_ups WHERE patient_id = :id AND status = 'SCHEDULED' AND due_at <= now() + interval '3 days'", id) > 0) {
            actions.add(new NextAction("ANSWER_FOLLOW_UP", "Answer your follow-up", "Your care team wants to know how you are recovering.", "/patient/follow-ups"));
        }
        Optional<Map<String, Object>> next = jdbc.sql("SELECT id, scheduled_start FROM consultations WHERE patient_id = :id AND status = 'SCHEDULED' AND scheduled_end > now() ORDER BY scheduled_start LIMIT 1")
                .param("id", id).query().listOfRows().stream().findFirst();
        String coordinator = jdbc.sql("""
                        SELECT u.full_name FROM patient_assignments a JOIN coordinators c ON c.id = a.coordinator_id JOIN users u ON u.id = c.user_id
                        WHERE a.patient_id = :id AND a.ended_at IS NULL""").param("id", id).query(String.class).optional().orElse(null);
        return new PatientDashboard(PatientProfileView.of(patient), journey.view(id), actions, inquiries, quotations, invoices,
                next.map(r -> ((Timestamp) r.get("scheduled_start")).toInstant()).orElse(null), next.map(r -> (UUID) r.get("id")).orElse(null), coordinator);
    }

    private void add(List<NextAction> actions, String sql, UUID patientId, String code, String title, String detail, String link) {
        jdbc.sql(sql).param("id", patientId).query(UUID.class).list().forEach(id -> actions.add(new NextAction(code, title, detail, link + id)));
    }

    private int count(String sql, UUID id) {
        return jdbc.sql(sql).param("id", id).query(Integer.class).single();
    }

    private Country country(String iso) {
        return countries.findByIsoCodeAndActiveTrue(iso.toUpperCase(Locale.ROOT))
                .orElseThrow(() -> ApiException.badRequest("UNKNOWN_COUNTRY", "Choose a country from the list."));
    }

    private PatientProfile require(UUID patientId) {
        return patients.findDetailed(patientId).orElseThrow(() -> ApiException.notFound("The patient"));
    }
}
