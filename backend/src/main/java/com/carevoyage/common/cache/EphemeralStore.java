package com.carevoyage.common.cache;

import java.time.Duration;
import java.util.Optional;

/** Short-lived shared state: rate counters, revoked sessions and cached JSON. */
public interface EphemeralStore {
    Optional<String> get(String key);

    void put(String key, String value, Duration ttl);

    void remove(String key);

    /** Adds one and returns the new value. The time to live starts with the first increment. */
    long increment(String key, Duration ttl);
}
