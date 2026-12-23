package com.carevoyage.common.cache;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.time.Duration;
import java.util.Optional;
import java.util.function.Supplier;

/** Caches read models as JSON. A cache problem never breaks a request, it only costs a query. */
@Slf4j
@Component
@RequiredArgsConstructor
public class JsonCache {
    private final EphemeralStore store;
    private final JsonMapper json;

    public <T> T getOrLoad(String key, TypeReference<T> type, Duration ttl, Supplier<T> loader) {
        try {
            Optional<String> cached = store.get("cache:" + key);
            if (cached.isPresent()) {
                return json.readValue(cached.get(), type);
            }
        } catch (RuntimeException e) {
            log.warn("Cache read failed for {}: {}", key, e.getMessage());
        }
        T value = loader.get();
        try {
            store.put("cache:" + key, json.writeValueAsString(value), ttl);
        } catch (RuntimeException e) {
            log.warn("Cache write failed for {}: {}", key, e.getMessage());
        }
        return value;
    }

    public void evict(String key) {
        store.remove("cache:" + key);
    }
}
