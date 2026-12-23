package com.carevoyage.common.util;

import com.carevoyage.common.crypto.Hashing;

import java.text.Normalizer;
import java.util.Locale;

public final class Slugs {
    private Slugs() {
    }

    public static String of(String text) {
        String slug = Normalizer.normalize(text, Normalizer.Form.NFD).replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "");
        return slug.length() > 110 ? slug.substring(0, 110) : slug;
    }

    /** Adds a short random suffix so that two records with the same name do not collide. */
    public static String unique(String text) {
        return of(text) + "-" + Hashing.randomToken(3).toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "x");
    }
}
