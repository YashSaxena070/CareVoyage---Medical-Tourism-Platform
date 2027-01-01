package com.carevoyage.notification.channel;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Deque;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ConcurrentLinkedDeque;

/** Keeps the latest emails in memory when no mail server is configured. Never active in production. */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "carevoyage.mail.enabled", havingValue = "false", matchIfMissing = true)
public class DevOutbox implements EmailSender {
    public record OutboxEmail(String to, String title, String body, String link, Instant sentAt) {
    }

    private static final int LIMIT = 200;
    private final Deque<OutboxEmail> emails = new ConcurrentLinkedDeque<>();

    @Override
    public String send(UUID id, String to, String title, String body, String link) {
        emails.addFirst(new OutboxEmail(to, title, body, link, Instant.now()));
        while (emails.size() > LIMIT) {
            emails.removeLast();
        }
        log.debug("Email to {}: {}", to, title);
        return null;
    }

    public List<OutboxEmail> find(String recipient) {
        return emails.stream().filter(e -> recipient == null || e.to().equalsIgnoreCase(recipient)).toList();
    }

    @Override
    public String name() {
        return "dev-outbox";
    }
}
