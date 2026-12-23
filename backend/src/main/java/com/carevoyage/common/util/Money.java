package com.carevoyage.common.util;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.util.Locale;

public final class Money {
    private Money() {
    }

    public static String inr(BigDecimal amount) {
        return of(amount, "INR");
    }

    public static String of(BigDecimal amount, String currency) {
        java.text.NumberFormat format = java.text.NumberFormat.getNumberInstance(Locale.US);
        format.setMinimumFractionDigits(2);
        format.setMaximumFractionDigits(2);
        return currency + " " + format.format(amount);
    }

    /**
     * A market estimate, rounded to three digits like on the website, so that it does not look more exact than it is.
     * Grouped the way the language does it: 12,700 is a small number for a French or German reader.
     */
    public static String estimate(BigDecimal amount, String currency, Locale locale) {
        BigDecimal rounded = amount.round(new MathContext(3, RoundingMode.HALF_UP));
        Locale digits = new Locale.Builder().setLocale(locale).setUnicodeLocaleKeyword("nu", "latn").build();
        return currency + " " + java.text.NumberFormat.getIntegerInstance(digits).format(rounded.setScale(0, RoundingMode.HALF_UP));
    }

    public static BigDecimal rounded(BigDecimal amount) {
        return amount.setScale(2, RoundingMode.HALF_UP);
    }
}
