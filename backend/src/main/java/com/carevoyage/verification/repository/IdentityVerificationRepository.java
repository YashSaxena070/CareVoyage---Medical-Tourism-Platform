package com.carevoyage.verification.repository;

import com.carevoyage.verification.entity.IdentityVerification;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface IdentityVerificationRepository extends JpaRepository<IdentityVerification, UUID> {
    Optional<IdentityVerification> findByPatientId(UUID patientId);
}
