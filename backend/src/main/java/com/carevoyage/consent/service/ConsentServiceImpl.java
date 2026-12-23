package com.carevoyage.consent.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.settings.SettingsService;
import com.carevoyage.consent.dto.ConsentDtos.ConsentView;
import com.carevoyage.consent.entity.ConsentType;
import com.carevoyage.consent.entity.PatientConsent;
import com.carevoyage.consent.repository.PatientConsentRepository;
import com.carevoyage.consent.service.ConsentService.SharingConsentRevoked;

import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import jakarta.servlet.http.HttpServletRequest;
import java.time.Clock;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ConsentServiceImpl implements ConsentService {
    private static final Map<ConsentType, String> STATEMENTS = Map.of(
            ConsentType.TERMS, "I accept the terms and conditions.",
            ConsentType.PRIVACY, "I have read the privacy policy and agree to the processing of my data for arranging my treatment.",
            ConsentType.WHATSAPP, "I agree to receive updates about my case on WhatsApp.",
            ConsentType.AI_PROCESSING, "I agree that CareVoyage may use automated tools, including an external language model, to read my uploaded documents for administrative purposes. Names and identity numbers are removed first. The result is never a diagnosis.");

    private final PatientConsentRepository consents;
    private final SettingsService settings;
    private final AuditService audit;
    private final ApplicationEventPublisher events;
    private final JdbcClient jdbc;
    private final Clock clock;

    @Override
    @Transactional
    public void grantAtRegistration(UUID patientId, boolean whatsapp) {
        for (ConsentType type : whatsapp ? List.of(ConsentType.TERMS, ConsentType.PRIVACY, ConsentType.WHATSAPP) : List.of(ConsentType.TERMS, ConsentType.PRIVACY)) {
            consents.save(create(patientId, type, STATEMENTS.get(type)));
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<ConsentView> list(UUID patientId) {
        Map<UUID, String> hospitals = new HashMap<>();
        return consents.findByPatientIdOrderByGrantedAtDesc(patientId).stream().map(c -> view(c, c.getHospitalId() == null ? null
                : hospitals.computeIfAbsent(c.getHospitalId(), id -> jdbc.sql("SELECT name FROM hospitals WHERE id = :id").param("id", id).query(String.class).single()))).toList();
    }

    @Override
    @Transactional
    public ConsentView grant(AuthUser me, ConsentType type) {
        if (type != ConsentType.AI_PROCESSING && type != ConsentType.WHATSAPP) {
            throw ApiException.badRequest("CONSENT_NOT_ALLOWED", "This consent is given on the page of the inquiry it belongs to.");
        }
        Optional<PatientConsent> active = consents.findFirstByPatientIdAndConsentTypeAndRevokedAtIsNull(me.patientId(), type);
        if (active.isPresent()) {
            return view(active.get(), null);
        }
        PatientConsent consent = consents.save(create(me.patientId(), type, STATEMENTS.get(type)));
        if (type == ConsentType.WHATSAPP) {
            setOptIn(me, true);
        }
        audit.record(me, "CONSENT_GRANTED", "consent", consent.getId(), me.patientId(), type.name());
        return view(consent, null);
    }

    @Override
    @Transactional
    public void grantSharing(AuthUser me, UUID inquiryId, UUID hospitalId, String hospitalName) {
        if (consents.findFirstByInquiryIdAndHospitalIdAndConsentTypeAndRevokedAtIsNull(inquiryId, hospitalId, ConsentType.MEDICAL_DATA_SHARING).isPresent()) {
            return;
        }
        PatientConsent consent = create(me.patientId(), ConsentType.MEDICAL_DATA_SHARING,
                "I agree that CareVoyage shares my medical history and the medical documents attached to this inquiry with " + hospitalName
                        + " and its treating doctor, only to assess my case. My identity documents are not shared.");
        consent.setInquiryId(inquiryId);
        consent.setHospitalId(hospitalId);
        consents.save(consent);
        audit.record(me, "CONSENT_GRANTED", "consent", consent.getId(), me.patientId(), "Medical data sharing with " + hospitalName);
    }

    @Override
    @Transactional
    public ConsentView revoke(AuthUser me, UUID consentId) {
        PatientConsent consent = consents.findById(consentId).filter(c -> c.getPatientId().equals(me.patientId()))
                .orElseThrow(() -> ApiException.notFound("The consent"));
        if (!revocable(consent.getConsentType())) {
            throw ApiException.badRequest("CONSENT_REQUIRED", "This consent is needed to run your account. You can ask for your account to be deleted instead.");
        }
        if (consent.getRevokedAt() == null) {
            consent.setRevokedAt(clock.instant());
            if (consent.getConsentType() == ConsentType.WHATSAPP) {
                setOptIn(me, false);
            }
            if (consent.getConsentType() == ConsentType.MEDICAL_DATA_SHARING) {
                events.publishEvent(new SharingConsentRevoked(consent.getInquiryId(), consent.getHospitalId()));
            }
            audit.record(me, "CONSENT_REVOKED", "consent", consent.getId(), me.patientId(), consent.getConsentType() + (consent.getHospitalId() == null ? "" : " for hospital " + consent.getHospitalId()));
        }
        return view(consent, null);
    }

    @Override
    @Transactional
    public void setWhatsApp(AuthUser me, boolean granted) {
        Optional<PatientConsent> active = consents.findFirstByPatientIdAndConsentTypeAndRevokedAtIsNull(me.patientId(), ConsentType.WHATSAPP);
        if (granted && active.isEmpty()) {
            consents.save(create(me.patientId(), ConsentType.WHATSAPP, STATEMENTS.get(ConsentType.WHATSAPP)));
        } else if (!granted) {
            active.ifPresent(c -> c.setRevokedAt(clock.instant()));
        }
    }

    private void setOptIn(AuthUser me, boolean value) {
        jdbc.sql("UPDATE users SET whatsapp_opt_in = :value, updated_at = now() WHERE id = :id").param("value", value).param("id", me.id()).update();
    }

    @Override
    @Transactional(readOnly = true)
    public boolean isActive(UUID patientId, ConsentType type) {
        return consents.findFirstByPatientIdAndConsentTypeAndRevokedAtIsNull(patientId, type).isPresent();
    }

    private PatientConsent create(UUID patientId, ConsentType type, String statement) {
        PatientConsent consent = new PatientConsent();
        consent.setPatientId(patientId);
        consent.setConsentType(type);
        consent.setStatement(statement);
        consent.setPolicyVersion(settings.text("policy.version"));
        consent.setGrantedAt(clock.instant());
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes) {
            HttpServletRequest request = attributes.getRequest();
            String agent = request.getHeader(HttpHeaders.USER_AGENT);
            consent.setIpAddress(request.getRemoteAddr());
            consent.setUserAgent(agent == null ? null : agent.substring(0, Math.min(300, agent.length())));
        }
        return consent;
    }

    private static boolean revocable(ConsentType type) {
        return type != ConsentType.TERMS && type != ConsentType.PRIVACY;
    }

    private static ConsentView view(PatientConsent c, String hospitalName) {
        return new ConsentView(c.getId(), c.getConsentType(), c.getStatement(), c.getPolicyVersion(), c.getHospitalId(), hospitalName,
                c.getInquiryId(), c.getGrantedAt(), c.getRevokedAt(), c.getRevokedAt() == null, revocable(c.getConsentType()));
    }
}
