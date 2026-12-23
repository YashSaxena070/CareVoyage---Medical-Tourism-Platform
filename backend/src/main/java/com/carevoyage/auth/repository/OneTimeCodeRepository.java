package com.carevoyage.auth.repository;

import com.carevoyage.auth.entity.OneTimeCode;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface OneTimeCodeRepository extends JpaRepository<OneTimeCode, UUID> {
    Optional<OneTimeCode> findFirstByUserIdAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(UUID userId, OneTimeCode.Purpose purpose);

    @Modifying(flushAutomatically = true)
    @Query("update OneTimeCode c set c.consumedAt = :now where c.user.id = :userId and c.purpose = :purpose and c.consumedAt is null")
    int invalidate(@Param("userId") UUID userId, @Param("purpose") OneTimeCode.Purpose purpose, @Param("now") Instant now);

    @Modifying
    @Query("delete from OneTimeCode c where c.expiresAt < :before")
    int deleteExpired(@Param("before") Instant before);
}
