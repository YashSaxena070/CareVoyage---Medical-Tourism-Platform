package com.carevoyage.notification.repository;

import com.carevoyage.notification.entity.DeliveryStatus;
import com.carevoyage.notification.entity.Notification;
import com.carevoyage.notification.entity.NotificationChannel;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface NotificationRepository extends JpaRepository<Notification, UUID> {
    Page<Notification> findByUserIdAndChannelOrderByCreatedAtDesc(UUID userId, NotificationChannel channel, Pageable page);

    long countByUserIdAndChannelAndReadAtIsNull(UUID userId, NotificationChannel channel);

    @Modifying
    @Query("update Notification n set n.readAt = :now where n.userId = :userId and n.readAt is null and (:id is null or n.id = :id)")
    int markRead(@Param("userId") UUID userId, @Param("id") UUID id, @Param("now") Instant now);

    /** One-time codes go first, because somebody waits for them on the screen. Rows being sent by another instance are skipped, not waited for. */
    @Query(value = "SELECT * FROM notifications WHERE status = 'QUEUED' AND next_attempt_at <= now() ORDER BY sensitive DESC, next_attempt_at LIMIT 20 FOR UPDATE SKIP LOCKED", nativeQuery = true)
    List<Notification> claimBatch();

    @Query("select n from Notification n where n.channel <> com.carevoyage.notification.entity.NotificationChannel.IN_APP and (:status is null or n.status = :status) order by n.createdAt desc")
    Page<Notification> deliveries(@Param("status") DeliveryStatus status, Pageable page);

    Optional<Notification> findFirstByProviderMessageId(String providerMessageId);
}
