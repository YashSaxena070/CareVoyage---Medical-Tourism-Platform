package com.carevoyage.notification.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "notifications")
public class Notification extends BaseEntity {
    private UUID userId;
    private String recipient;

    @Enumerated(EnumType.STRING)
    private NotificationChannel channel;

    @Enumerated(EnumType.STRING)
    private NotificationType notificationType;
    private String title;
    private String body;
    private String link;
    private boolean sensitive;

    @Enumerated(EnumType.STRING)
    private DeliveryStatus status;
    private String provider;
    private String providerMessageId;
    private String error;
    private int attempts;
    private Instant nextAttemptAt;
    private Instant sentAt;
    private Instant readAt;
}
