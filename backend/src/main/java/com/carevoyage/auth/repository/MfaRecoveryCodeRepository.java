package com.carevoyage.auth.repository;

import com.carevoyage.auth.entity.MfaRecoveryCode;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface MfaRecoveryCodeRepository extends JpaRepository<MfaRecoveryCode, UUID> {
    Optional<MfaRecoveryCode> findByUserIdAndCodeHashAndUsedAtIsNull(UUID userId, String codeHash);

    @Modifying
    @Query("delete from MfaRecoveryCode c where c.userId = :userId")
    void deleteForUser(@Param("userId") UUID userId);
}
