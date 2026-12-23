package com.carevoyage.common.util;

import com.carevoyage.common.error.ApiException;

import java.util.Arrays;
import java.util.Locale;

/** Guards state machines: an action is possible only from the listed states. */
public final class States {
    private States() {
    }

    @SafeVarargs
    public static <E extends Enum<E>> void require(E current, E... allowed) {
        if (!Arrays.asList(allowed).contains(current)) {
            throw ApiException.conflict("INVALID_STATUS", "This is not possible while the status is \"" + label(current) + "\".");
        }
    }

    public static String label(Enum<?> value) {
        return value.name().toLowerCase(Locale.ROOT).replace('_', ' ');
    }
}
