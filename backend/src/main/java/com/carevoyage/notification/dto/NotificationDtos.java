package com.carevoyage.notification.dto;

import com.carevoyage.common.web.PageResponse;
import com.carevoyage.notification.entity.DeliveryStatus;
import com.carevoyage.notification.entity.NotificationChannel;
import com.carevoyage.notification.entity.NotificationType;

import org.jspecify.annotations.Nullable;

import java.time.Instant;
import java.util.UUID;

public final class NotificationDtos {
    private NotificationDtos() {
    }

    public record NotificationView(UUID id, NotificationType type, String title, String body, @Nullable String link, Instant createdAt, boolean read) {
    }

    public record NotificationFeed(PageResponse<NotificationView> page, long unread) {
    }

    public record DeliveryView(UUID id, NotificationType type, NotificationChannel channel, String recipient, String title,
                               DeliveryStatus status, @Nullable String provider, int attempts, @Nullable String error, Instant createdAt, @Nullable Instant sentAt) {
    }
}
