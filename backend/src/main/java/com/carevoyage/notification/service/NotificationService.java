package com.carevoyage.notification.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.notification.dto.NotificationDtos.DeliveryView;
import com.carevoyage.notification.dto.NotificationDtos.EmailChoices;
import com.carevoyage.notification.dto.NotificationDtos.NotificationFeed;
import com.carevoyage.notification.entity.DeliveryStatus;
import com.carevoyage.notification.entity.NotificationTopic;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.user.entity.User;

import java.util.Collection;
import java.util.Set;
import java.util.UUID;

public interface NotificationService {
    /** Queues the message in the caller's transaction. args fill the placeholders of the localized text. */
    void notify(User user, NotificationType type, String link, Object... args);

    void notifyAll(Collection<User> users, NotificationType type, String link, Object... args);

    /** One-time codes go by email only and are erased from the database after sending. */
    void sendCode(User user, NotificationType type, String code, String link);

    NotificationFeed feed(UUID userId, int page, int size);

    void markRead(UUID userId, UUID notificationId);

    EmailChoices emailChoices(AuthUser me);

    EmailChoices chooseEmails(AuthUser me, Set<NotificationTopic> emailOff);

    /** Puts a failed message into the queue again. */
    void sendAgain(AuthUser me, UUID notificationId);

    PageResponse<DeliveryView> deliveries(DeliveryStatus status, int page, int size);
}
