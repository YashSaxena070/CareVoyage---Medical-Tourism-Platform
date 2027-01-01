package com.carevoyage.notification.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.notification.dto.NotificationDtos.DeliveryView;
import com.carevoyage.notification.dto.NotificationDtos.EmailChoices;
import com.carevoyage.notification.dto.NotificationDtos.NotificationFeed;
import com.carevoyage.notification.dto.NotificationDtos.NotificationView;
import com.carevoyage.notification.entity.DeliveryStatus;
import com.carevoyage.notification.entity.Notification;
import com.carevoyage.notification.entity.NotificationChannel;
import com.carevoyage.notification.entity.NotificationTopic;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.repository.NotificationRepository;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.context.MessageSource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class NotificationServiceImpl implements NotificationService {
    private final NotificationRepository notifications;
    private final UserRepository users;
    private final AuditService audit;
    private final MessageSource messages;
    private final CareVoyageProperties properties;
    private final Clock clock;

    @Override
    @Transactional
    public void notify(User user, NotificationType type, String link, Object... args) {
        String title = messages.getMessage(type + ".title", args, user.locale());
        String body = messages.getMessage(type + ".body", args, user.locale());
        save(user, type, NotificationChannel.IN_APP, user.getEmail(), title, body, link, false);
        // Outside the platform a message says less: no names of patients, no hospital and nothing somebody wrote about a treatment
        // The finished text is no fallback for getMessage, which would format it again and lose the apostrophe of a name
        String outsideTitle = Objects.requireNonNullElse(messages.getMessage(type + ".outsideTitle", args, null, user.locale()), title);
        String outsideBody = Objects.requireNonNullElse(messages.getMessage(type + ".outsideBody", args, null, user.locale()), body);
        if (!user.getEmailOff().contains(type.getTopic().name())) {
            save(user, type, NotificationChannel.EMAIL, user.getEmail(), outsideTitle, outsideBody, link, false);
        }
        if (type.isWhatsapp() && user.isWhatsappOptIn() && user.getPhone() != null && properties.whatsapp().enabled()) {
            save(user, type, NotificationChannel.WHATSAPP, user.getPhone(), outsideTitle, outsideBody, link, false);
        }
    }

    @Override
    @Transactional
    public void notifyAll(Collection<User> users, NotificationType type, String link, Object... args) {
        users.forEach(user -> notify(user, type, link, args));
    }

    @Override
    @Transactional
    public void sendCode(User user, NotificationType type, String code, String link) {
        Object[] args = {code, user.getFullName()};
        save(user, type, NotificationChannel.EMAIL, user.getEmail(), messages.getMessage(type + ".title", args, user.locale()),
                messages.getMessage(type + ".body", args, user.locale()),
                // Behind the #, a browser never sends the address to a server, so it reaches no log
                link + "#email=" + URLEncoder.encode(user.getEmail(), StandardCharsets.UTF_8), true);
    }

    private void save(User user, NotificationType type, NotificationChannel channel, String recipient, String title, String body, String link, boolean sensitive) {
        Notification n = new Notification();
        n.setUserId(user.getId());
        n.setRecipient(recipient);
        n.setNotificationType(type);
        n.setChannel(channel);
        n.setTitle(title);
        n.setBody(body);
        n.setLink(link);
        n.setSensitive(sensitive);
        n.setNextAttemptAt(clock.instant());
        n.setStatus(channel == NotificationChannel.IN_APP ? DeliveryStatus.DELIVERED : DeliveryStatus.QUEUED);
        notifications.save(n);
    }

    @Override
    @Transactional(readOnly = true)
    public NotificationFeed feed(UUID userId, int page, int size) {
        Page<Notification> found = notifications.findByUserIdAndChannelOrderByCreatedAtDesc(userId, NotificationChannel.IN_APP, PageResponse.request(page, size, Sort.unsorted()));
        return new NotificationFeed(PageResponse.of(found, n -> new NotificationView(n.getId(), n.getNotificationType(), n.getTitle(),
                n.getBody(), n.getLink(), n.getCreatedAt(), n.getReadAt() != null)),
                notifications.countByUserIdAndChannelAndReadAtIsNull(userId, NotificationChannel.IN_APP));
    }

    @Override
    @Transactional
    public void markRead(UUID userId, UUID notificationId) {
        notifications.markRead(userId, notificationId, clock.instant());
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<DeliveryView> deliveries(DeliveryStatus status, int page, int size) {
        return PageResponse.of(notifications.deliveries(status, PageResponse.request(page, size, Sort.unsorted())),
                n -> new DeliveryView(n.getId(), n.getNotificationType(), n.getChannel(), mask(n.getRecipient()), n.getTitle(), n.getStatus(),
                        n.getProvider(), n.getAttempts(), n.getError(), n.getCreatedAt(), n.getSentAt(), repeatable(n)));
    }

    /** The text of a one-time code is gone after the last attempt. */
    private static boolean repeatable(Notification n) {
        return n.getStatus() == DeliveryStatus.FAILED && !n.isSensitive();
    }

    @Override
    @Transactional
    public void sendAgain(AuthUser me, UUID notificationId) {
        Notification n = notifications.findById(notificationId).orElseThrow(() -> ApiException.notFound("The message"));
        if (!repeatable(n)) {
            throw ApiException.conflict("NOT_REPEATABLE", "Only failed messages can be sent again. A one-time code has to be requested again.");
        }
        n.setStatus(DeliveryStatus.QUEUED);
        n.setAttempts(0);
        n.setNextAttemptAt(clock.instant());
        audit.record(me, "NOTIFICATION_SENT_AGAIN", "notification", n.getId(), null, n.getNotificationType() + " by " + n.getChannel());
    }

    @Override
    @Transactional(readOnly = true)
    public EmailChoices emailChoices(AuthUser me) {
        return choices(me, users.findById(me.id()).orElseThrow());
    }

    @Override
    @Transactional
    public EmailChoices chooseEmails(AuthUser me, Set<NotificationTopic> emailOff) {
        if (!NotificationTopic.choicesOf(me.role()).containsAll(emailOff)) {
            throw ApiException.badRequest("UNKNOWN_TOPIC", "The emails of this topic cannot be switched off.");
        }
        User user = users.findById(me.id()).orElseThrow();
        user.setEmailOff(emailOff.stream().map(Enum::name).sorted().collect(Collectors.toCollection(ArrayList::new)));
        return choices(me, user);
    }

    private static EmailChoices choices(AuthUser me, User user) {
        return new EmailChoices(NotificationTopic.choicesOf(me.role()), user.getEmailOff().stream().map(NotificationTopic::valueOf).toList());
    }

    private static String mask(String recipient) {
        return recipient == null || recipient.length() < 5 ? "***" : recipient.substring(0, 2) + "***" + recipient.substring(recipient.length() - 3);
    }
}
