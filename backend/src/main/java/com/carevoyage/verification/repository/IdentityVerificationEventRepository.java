package com.carevoyage.verification.repository;

import com.carevoyage.verification.entity.IdentityVerificationEvent;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface IdentityVerificationEventRepository extends JpaRepository<IdentityVerificationEvent, UUID> {
}
