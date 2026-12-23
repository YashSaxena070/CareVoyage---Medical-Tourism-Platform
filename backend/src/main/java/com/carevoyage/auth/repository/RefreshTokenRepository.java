package com.carevoyage.auth.repository;

import com.carevoyage.auth.entity.RefreshToken;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from RefreshToken t join fetch t.user where t.tokenHash = :hash")
    Optional<RefreshToken> findForRotation(@Param("hash") String hash);

    @Query("select t from RefreshToken t where t.user.id = :userId and t.revokedAt is null and t.rotatedAt is null and t.expiresAt > :now order by t.createdAt desc")
    List<RefreshToken> findActive(@Param("userId") UUID userId, @Param("now") Instant now);

    @Query("select distinct t.familyId from RefreshToken t where t.user.id = :userId and t.revokedAt is null and t.expiresAt > :now")
    List<UUID> findActiveFamilies(@Param("userId") UUID userId, @Param("now") Instant now);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update RefreshToken t set t.revokedAt = :now, t.revokeReason = :reason where t.familyId = :family and t.revokedAt is null")
    int revokeFamily(@Param("family") UUID family, @Param("now") Instant now, @Param("reason") String reason);

    @Modifying
    @Query("delete from RefreshToken t where t.expiresAt < :before")
    int deleteExpired(@Param("before") Instant before);
}
