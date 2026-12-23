package com.carevoyage.consent.repository;

import com.carevoyage.consent.entity.ConsentType;
import com.carevoyage.consent.entity.PatientConsent;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PatientConsentRepository extends JpaRepository<PatientConsent, UUID> {
    List<PatientConsent> findByPatientIdOrderByGrantedAtDesc(UUID patientId);

    Optional<PatientConsent> findFirstByPatientIdAndConsentTypeAndRevokedAtIsNull(UUID patientId, ConsentType type);

    Optional<PatientConsent> findFirstByInquiryIdAndHospitalIdAndConsentTypeAndRevokedAtIsNull(UUID inquiryId, UUID hospitalId, ConsentType type);
}
