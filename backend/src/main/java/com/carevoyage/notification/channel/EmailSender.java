package com.carevoyage.notification.channel;

public interface EmailSender {
    /** Returns the provider's message ID. Throws when the message was not accepted. */
    String send(String to, String title, String body, String link);

    String name();
}
