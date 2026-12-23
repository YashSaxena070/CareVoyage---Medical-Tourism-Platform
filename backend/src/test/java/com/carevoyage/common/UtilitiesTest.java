package com.carevoyage.common;

import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.util.Ids;
import com.carevoyage.common.util.Money;
import com.carevoyage.common.util.Slugs;
import com.carevoyage.common.util.States;
import com.carevoyage.common.util.Zones;
import com.carevoyage.payment.entity.PaymentStatus;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class UtilitiesTest {
    @Test
    void moneyIsWrittenWithTwoDigitsAndGroupedByLanguage() {
        assertThat(Money.inr(new BigDecimal("252002.5"))).isEqualTo("INR 252,002.50");
        assertThat(Money.estimate(new BigDecimal("12734.4"), "EUR", Locale.GERMANY)).isEqualTo("EUR 12.700");
        assertThat(Money.estimate(new BigDecimal("4187"), "GBP", Locale.UK)).as("the same amount as in the table").isEqualTo("GBP 4,190");
        assertThat(Money.estimate(new BigDecimal("12700"), "SAR", Locale.of("ar"))).as("digits every reader of an invoice can copy").matches("SAR 12.700");
        assertThat(Money.rounded(new BigDecimal("0.005"))).isEqualByComparingTo("0.01");
    }

    @Test
    void slugsAreSafeForAddresses() {
        assertThat(Slugs.of("  Clinique Sainte-Élodie & Söhne! ")).isEqualTo("clinique-sainte-elodie-sohne");
        assertThat(Slugs.of("x".repeat(300))).hasSize(110);
        assertThat(Slugs.unique("Same name")).startsWith("same-name-").matches("[a-z0-9-]+").isNotEqualTo(Slugs.unique("Same name"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"Mars/Olympus", "", "'; DROP TABLE users"})
    void anUnknownTimeZoneBecomesUtc(String value) {
        assertThat(Zones.normalize(value)).isEqualTo("UTC");
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {"Europe/London | en | Saturday 4 July 2026, 11:30 (Europe/London)", "Asia/Kolkata | de | Samstag 4 Juli 2026, 16:00 (Asia/Kolkata)", "Asia/Dubai | fr | samedi 4 juillet 2026, 14:30 (Asia/Dubai)"})
    void timesAreShownInTheZoneAndLanguageOfTheReader(String zone, String language, String expected) {
        assertThat(Zones.format(Instant.parse("2026-07-04T10:30:00Z"), Zones.parse(zone), Locale.of(language))).isEqualTo(expected);
    }

    @Test
    void aForbiddenStepNamesTheCurrentStatus() {
        assertThatThrownBy(() -> States.require(PaymentStatus.CAPTURED, PaymentStatus.CREATED, PaymentStatus.AUTHORIZED)).isInstanceOf(ApiException.class).hasMessageContaining("captured");
        States.require(PaymentStatus.CREATED, PaymentStatus.CREATED);
    }

    @Test
    void newIdentifiersAreUniqueAndSortedByTime() throws Exception {
        UUID first = Ids.next();
        Thread.sleep(3);
        UUID second = Ids.next();
        assertThat(first.version()).isEqualTo(7);
        assertThat(second.toString()).isGreaterThan(first.toString());
        assertThat(IntStream.range(0, 20_000).mapToObj(i -> Ids.next()).distinct().count()).isEqualTo(20_000);
    }
}
