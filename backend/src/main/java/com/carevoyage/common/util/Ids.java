package com.carevoyage.common.util;

import com.carevoyage.common.crypto.Hashing;

import java.nio.ByteBuffer;
import java.util.UUID;

/** Time-ordered UUIDv7 for rows written with plain SQL. */
public final class Ids {
    private Ids() {
    }

    public static UUID next() {
        byte[] random = Hashing.randomBytes(10);
        long millis = System.currentTimeMillis();
        long high = (millis << 16) | 0x7000L | ((random[0] & 0x0FL) << 8) | (random[1] & 0xFFL);
        long low = ByteBuffer.wrap(random, 2, 8).getLong();
        return new UUID(high, (low & 0x3FFFFFFFFFFFFFFFL) | 0x8000000000000000L);
    }
}
