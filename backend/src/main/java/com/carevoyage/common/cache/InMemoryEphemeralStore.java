package com.carevoyage.common.cache;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.github.benmanes.caffeine.cache.Expiry;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Optional;

/** Single-instance fallback for development without Redis. */
@Component
@ConditionalOnProperty(name = "carevoyage.redis.enabled", havingValue = "false", matchIfMissing = true)
public class InMemoryEphemeralStore implements EphemeralStore {
    private record Entry(String value, long ttlNanos) {
    }

    private final Cache<String, Entry> cache = Caffeine.newBuilder().maximumSize(100_000)
            .expireAfter(new Expiry<String, Entry>() {
                @Override
                public long expireAfterCreate(String key, Entry entry, long now) {
                    return entry.ttlNanos();
                }

                @Override
                public long expireAfterUpdate(String key, Entry entry, long now, long remaining) {
                    return entry.ttlNanos() < 0 ? remaining : entry.ttlNanos();
                }

                @Override
                public long expireAfterRead(String key, Entry entry, long now, long remaining) {
                    return remaining;
                }
            }).build();

    @Override
    public Optional<String> get(String key) {
        return Optional.ofNullable(cache.getIfPresent(key)).map(Entry::value);
    }

    @Override
    public void put(String key, String value, Duration ttl) {
        cache.put(key, new Entry(value, ttl.toNanos()));
    }

    @Override
    public void remove(String key) {
        cache.invalidate(key);
    }

    @Override
    public long increment(String key, Duration ttl) {
        Entry entry = cache.asMap().compute(key, (k, old) -> old == null
                ? new Entry("1", ttl.toNanos())
                : new Entry(String.valueOf(Long.parseLong(old.value()) + 1), -1));
        return Long.parseLong(entry.value());
    }
}
