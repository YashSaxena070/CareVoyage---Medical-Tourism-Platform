package com.carevoyage.common.storage;

import java.time.Duration;

/** Private file storage. Nothing stored here ever gets a public address. */
public interface ObjectStorage {
    void put(String key, byte[] content, String contentType);

    byte[] get(String key);

    void delete(String key);

    /** A link that works without login for a very short time. */
    String signedUrl(String key, String filename, String contentType, Duration ttl);

    String name();
}
