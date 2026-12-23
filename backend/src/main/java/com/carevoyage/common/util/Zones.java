package com.carevoyage.common.util;

import java.time.DateTimeException;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** Time zones come from browsers and forms, so an unknown value falls back to UTC instead of failing. */
public final class Zones {
    private Zones() {
    }

    public static ZoneId parse(String value) {
        try {
            return value == null ? ZoneOffset.UTC : ZoneId.of(value);
        } catch (DateTimeException e) {
            return ZoneOffset.UTC;
        }
    }

    public static String normalize(String value) {
        ZoneId zone = parse(value);
        return zone.equals(ZoneOffset.UTC) ? "UTC" : zone.getId();
    }

    public static String format(Instant instant, ZoneId zone, Locale locale) {
        return DateTimeFormatter.ofPattern("EEEE d MMMM yyyy, HH:mm", locale).format(instant.atZone(zone)) + " (" + zone.getId() + ")";
    }
}
