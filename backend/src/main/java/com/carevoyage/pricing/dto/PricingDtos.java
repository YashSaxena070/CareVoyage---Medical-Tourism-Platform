package com.carevoyage.pricing.dto;

import com.carevoyage.hospital.entity.PriceSource;
import com.carevoyage.pricing.entity.Country;
import com.carevoyage.pricing.entity.Reliability;

import org.jspecify.annotations.Nullable;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class PricingDtos {
    public static final String CURRENCIES = "USD|GBP|EUR|CAD|AUD|AED|SAR|INR";

    private PricingDtos() {
    }

    public record CountryView(String code, String name, String currency, String language, String phoneCode, String timeZone, boolean sourceMarket) {
        public static CountryView of(Country c) {
            return new CountryView(c.getIsoCode(), c.getName(), c.getCurrencyCode(), c.getDefaultLanguage(), c.getPhoneCode(), c.getTimeZone(), c.isSourceMarket());
        }
    }

    /** rate is how much of the currency one INR buys. */
    public record RateView(String currency, BigDecimal rate, String provider, Instant fetchedAt, boolean live) {
    }

    public record VisitorContext(CountryView country, String currency, String language, String detectedBy) {
    }

    public record BenchmarkView(UUID id, String treatmentSlug, String treatmentName, String countryCode, String countryName,
                                BigDecimal amountMin, BigDecimal amountMax, String currency, BigDecimal minInr, BigDecimal maxInr,
                                @Nullable String sourceName, @Nullable String sourceUrl, Reliability reliability, @Nullable LocalDate lastVerifiedOn, @Nullable String notes, boolean demo) {
    }

    public record BenchmarkRequest(@NotBlank String treatmentSlug, @NotBlank @Size(min = 2, max = 2) String countryCode,
                                   @NotNull @Positive @Digits(integer = 12, fraction = 2) BigDecimal amountMin,
                                   @NotNull @Positive @Digits(integer = 12, fraction = 2) BigDecimal amountMax,
                                   @NotBlank @jakarta.validation.constraints.Pattern(regexp = CURRENCIES, message = "Choose a supported currency") String currency,
                                   @Size(max = 200) String sourceName,
                                   @Size(max = 500) @jakarta.validation.constraints.Pattern(regexp = "^$|https?://.+", message = "Enter a full web address") String sourceUrl,
                                   @NotNull Reliability reliability, LocalDate lastVerifiedOn, @Size(max = 500) String notes) {
    }

    /** A return flight and a visa for one person, and a room for one night. */
    public record TravelCosts(BigDecimal flightMinInr, BigDecimal flightMaxInr, BigDecimal visaInr, BigDecimal stayNightMinInr, BigDecimal stayNightMaxInr,
                              String sourceName, Reliability reliability, @Nullable LocalDate lastVerifiedOn, boolean demo) {
    }

    /** Countries without figures are listed too, so that nobody overlooks them. */
    public record TravelCostView(String countryCode, String countryName, boolean sourceMarket, @Nullable TravelCosts costs) {
    }

    public record TravelCostRequest(@NotNull @Positive @Digits(integer = 12, fraction = 2) BigDecimal flightMinInr,
                                    @NotNull @Positive @Digits(integer = 12, fraction = 2) BigDecimal flightMaxInr,
                                    @NotNull @PositiveOrZero @Digits(integer = 12, fraction = 2) BigDecimal visaInr,
                                    @NotNull @Positive @Digits(integer = 12, fraction = 2) BigDecimal stayNightMinInr,
                                    @NotNull @Positive @Digits(integer = 12, fraction = 2) BigDecimal stayNightMaxInr,
                                    @NotBlank @Size(max = 200) String sourceName, @NotNull Reliability reliability, LocalDate lastVerifiedOn) {
    }

    /** Amounts in INR and in the visitor's currency. */
    public record CostRange(BigDecimal minInr, BigDecimal maxInr, BigDecimal min, BigDecimal max) {
    }

    /** The counts are travellers for flights and visas, and nights for the accommodation. */
    public record CostLine(String code, String label, @Nullable String detail, Integer minCount, Integer maxCount, CostRange range) {
    }

    public record PriceEvidence(String kind, @Nullable String sourceName, @Nullable String sourceUrl, Reliability reliability, @Nullable LocalDate lastVerifiedOn, @Nullable String notes, boolean demo) {
    }

    public record HospitalEstimate(String hospitalSlug, String hospitalName, String city, String packageName, int stayDays, CostRange range,
                                   PriceSource priceSource, @Nullable LocalDate lastVerifiedOn, boolean demo) {
    }

    public record Savings(boolean likely, BigDecimal typicalInr, BigDecimal typical, int typicalPercent, BigDecimal lowInr, BigDecimal highInr,
                          BigDecimal low, BigDecimal high) {
    }

    /** Without figures for the journey from this country travelEvidence is empty. The total then covers only the treatment and the agency fee, and nothing is said about savings. */
    public record Comparison(String treatmentSlug, String treatmentName, CountryView country, RateView rate, int travellers, @Nullable CostRange home,
                             @Nullable PriceEvidence homeEvidence, @Nullable CostRange indiaTreatment, @Nullable PriceEvidence indiaEvidence, @Nullable PriceEvidence travelEvidence, List<CostLine> extras,
                             @Nullable CostRange indiaTotal, @Nullable Savings savings, List<HospitalEstimate> hospitals, int stayMinDays, int stayMaxDays,
                             String disclaimer) {
    }
}
