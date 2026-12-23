package com.carevoyage.consultation.video;

import java.time.Instant;

public interface VideoProvider {
    String name();

    /** Address of a new room with an unguessable name. Stored encrypted. */
    String createRoom();

    /** The address one person may use to join. */
    String joinUrl(String roomUrl, String displayName, boolean moderator, Instant validUntil);
}
