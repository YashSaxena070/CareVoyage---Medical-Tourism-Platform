package com.carevoyage.common;

import com.carevoyage.common.cache.EphemeralStore;
import com.carevoyage.common.cache.InMemoryEphemeralStore;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;

class EphemeralStoreTest {
    private final EphemeralStore store = new InMemoryEphemeralStore();

    @Test
    void valuesDisappearAfterTheirTime() throws Exception {
        store.put("a", "1", Duration.ofMillis(80));
        assertThat(store.get("a")).contains("1");
        Thread.sleep(120);
        assertThat(store.get("a")).isEmpty();
    }

    /** Otherwise somebody who keeps trying would extend or shorten the lock. */
    @Test
    void theTimeOfACounterStartsWithTheFirstIncrement() throws Exception {
        assertThat(store.increment("n", Duration.ofMillis(200))).isEqualTo(1);
        Thread.sleep(120);
        assertThat(store.increment("n", Duration.ofMillis(200))).isEqualTo(2);
        Thread.sleep(120);
        assertThat(store.increment("n", Duration.ofMillis(200))).isEqualTo(1);
        store.remove("n");
        assertThat(store.get("n")).isEmpty();
    }

    @Test
    void parallelIncrementsAreAllCounted() {
        IntStream.range(0, 1000).parallel().forEach(i -> store.increment("p", Duration.ofMinutes(1)));
        assertThat(store.get("p")).contains("1000");
    }
}
