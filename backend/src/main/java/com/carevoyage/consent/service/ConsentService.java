package com.carevoyage.consent.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.consent.dto.ConsentDtos.ConsentView;
import com.carevoyage.consent.entity.ConsentType;

import java.util.List;
import java.util.UUID;

public interface ConsentService {
    /** Published when a patient withdraws a hospital's access to an inquiry. */
    record SharingConsentRevoked(UUID inquiryId, UUID hospitalId) {
    }

    void grantAtRegistration(UUID patientId, boolean whatsapp);

    List<ConsentView> list(UUID patientId);

    /** Consents a patient can switch on themselves. Sharing consent is given per hospital on an inquiry. */
    ConsentView grant(AuthUser me, ConsentType type);

    void grantSharing(AuthUser me, UUID inquiryId, UUID hospitalId, String hospitalName);

    ConsentView revoke(AuthUser me, UUID consentId);

    void setWhatsApp(AuthUser me, boolean granted);

    boolean isActive(UUID patientId, ConsentType type);
}
