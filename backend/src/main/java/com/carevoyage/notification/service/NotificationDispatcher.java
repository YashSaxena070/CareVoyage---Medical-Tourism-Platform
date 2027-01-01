package com.carevoyage.notification.service;

import com.carevoyage.notification.channel.EmailSender;
import com.carevoyage.notification.channel.WhatsAppSender;
import com.carevoyage.notification.entity.DeliveryStatus;
import com.carevoyage.notification.entity.Notification;
import com.carevoyage.notification.entity.NotificationChannel;
import com.carevoyage.notification.repository.NotificationRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;

/** Sends queued email and WhatsApp messages with retries. */
@Slf4j
@Component
@RequiredArgsConstructor
public class NotificationDispatcher {
    /** About two hours. A one-time code is worthless by then, so it gets fewer attempts. */
    private static final int MAX_ATTEMPTS = 8;
    private static final int CODE_ATTEMPTS = 4;

    private final NotificationRepository notifications;
    private final EmailSender email;
    private final WhatsAppSender whatsApp;
    private final Clock clock;

    @Scheduled(fixedDelayString = "${carevoyage.notifications.dispatch-interval:PT4S}", initialDelayString = "PT3S")
    @Transactional
    public void dispatch() {
        for (Notification n : notifications.claimBatch()) {
            n.setAttempts(n.getAttempts() + 1);
            try {
                if (n.getChannel() == NotificationChannel.EMAIL) {
                    n.setProviderMessageId(email.send(n.getId(), n.getRecipient(), n.getTitle(), n.getBody(), n.getLink()));
                    n.setProvider(email.name());
                } else {
                    n.setProviderMessageId(whatsApp.send(n.getRecipient(), n.getTitle(), n.getLink()));
                    n.setProvider(whatsApp.name());
                }
                n.setStatus(DeliveryStatus.SENT);
                n.setSentAt(clock.instant());
                n.setError(null);
                eraseIfSensitive(n);
            } catch (RuntimeException e) {
                log.warn("Notification {} attempt {} failed: {}", n.getId(), n.getAttempts(), e.getMessage());
                String message = String.valueOf(e.getMessage());
                n.setError(message.substring(0, Math.min(400, message.length())));
                if (e instanceof EmailSender.Refused || n.getAttempts() >= (n.isSensitive() ? CODE_ATTEMPTS : MAX_ATTEMPTS)) {
                    n.setStatus(DeliveryStatus.FAILED);
                    eraseIfSensitive(n);
                } else {
                    n.setNextAttemptAt(clock.instant().plusSeconds(30L * (1L << n.getAttempts())));
                }
            }
        }
    }

    private static void eraseIfSensitive(Notification n) {
        if (n.isSensitive()) {
            n.setBody("Removed after sending because it contained a one-time code.");
            n.setTitle(n.getTitle().replaceAll("\\d{6}", "******"));
        }
    }
}
