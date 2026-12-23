package com.carevoyage.common.cache;

import com.carevoyage.common.persistence.AfterCommit;
import com.carevoyage.common.util.Ids;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.util.function.Supplier;

/** Cache for public pages. Every change of public content starts a new version, so old entries are never read again. */
@Slf4j
@Component
@RequiredArgsConstructor
public class CatalogueCache {
    private static final String VERSION = "catalogue-version";
    private final JsonCache cache;
    private final EphemeralStore store;
    private final Clock clock;

    public <T> T get(String key, TypeReference<T> type, Supplier<T> loader) {
        String version;
        try {
            version = version();
        } catch (RuntimeException e) {
            log.warn("The cache is not available: {}", e.getMessage());
            return loader.get();
        }
        return cache.getOrLoad("catalogue:" + version + ":" + key, type, Duration.ofMinutes(10), loader);
    }

    /**
     * The website keeps its copies under this version too. The day belongs to it, because a certificate can end without a change.
     * A lost version gets a new value and never an old one: nobody knows what changed in between.
     */
    public String version() {
        return store.get(VERSION).orElseGet(this::startNewVersion) + "." + LocalDate.now(clock);
    }

    /** Waits for the commit, otherwise a parallel request could cache the old state under the new version. */
    public void changed() {
        AfterCommit.run(() -> {
            try {
                startNewVersion();
            } catch (RuntimeException e) {
                log.error("The cache is not available. Public pages can show the old state for up to ten minutes: {}", e.getMessage());
            }
        });
    }

    private String startNewVersion() {
        String version = Ids.next().toString();
        store.put(VERSION, version, Duration.ofDays(30));
        return version;
    }
}
