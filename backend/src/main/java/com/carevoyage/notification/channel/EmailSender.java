package com.carevoyage.notification.channel;

import java.util.UUID;

public interface EmailSender {
    /** The message will never be accepted, so another attempt makes no sense. */
    class Refused extends RuntimeException {
        public Refused(String message) {
            super(message);
        }
    }

    /** Returns the provider's message ID. Throws when the message was not accepted. The same id is used for every attempt, so that nobody receives a message twice. */
    String send(UUID id, String to, String title, String body, String link);

    String name();
}
