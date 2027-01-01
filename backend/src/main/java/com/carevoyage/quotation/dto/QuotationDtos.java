package com.carevoyage.quotation.dto;

import com.carevoyage.quotation.entity.ChargeCategory;
import com.carevoyage.quotation.entity.QuotationStatus;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class QuotationDtos {
    private QuotationDtos() {
    }

    /** The rate at the moment the quotation was sent. It never changes afterwards. */
    public record RateSnapshot(String currency, BigDecimal rate, String provider, Instant takenAt) {
    }

    public record QuotationLine(ChargeCategory category, String categoryLabel, String description, int quantity, BigDecimal unitAmountInr,
                                BigDecimal amountInr, @Nullable BigDecimal amount, boolean estimate) {
    }

    public record QuotationView(UUID id, String reference, UUID caseId, UUID inquiryId, String inquiryReference, String treatmentName, String treatmentSlug, UUID patientId,
                                String patientName, String patientNumber, String hospitalName, String hospitalSlug, String hospitalCity, @Nullable String doctorName,
                                QuotationStatus status, boolean provisional, String title, BigDecimal totalInr, @Nullable BigDecimal total, @Nullable RateSnapshot rate,
                                int estimatedStayDays, int estimatedRecoveryDays, List<String> exclusions, String terms, LocalDate validUntil,
                                @Nullable Instant hospitalConfirmedAt, @Nullable Instant doctorConfirmedAt, @Nullable Instant sentAt, @Nullable Instant respondedAt, @Nullable String responseNote,
                                Instant createdAt, List<QuotationLine> items) {
    }

    public record QuotationItemRequest(@NotNull ChargeCategory category, @NotBlank @Size(max = 300) String description, @Min(1) @Max(1000) int quantity,
                                       @NotNull @PositiveOrZero @Digits(integer = 10, fraction = 2) BigDecimal unitAmountInr, boolean estimate) {
    }

    public record ValidityRequest(@NotNull @Future LocalDate validUntil) {
    }

    public record QuotationRequest(@NotNull UUID caseId, @NotBlank @Size(max = 200) String title, @NotNull @Min(0) @Max(180) Integer estimatedStayDays,
                                   @NotNull @Min(0) @Max(365) Integer estimatedRecoveryDays, @NotNull @Size(max = 30) List<@NotBlank @Size(max = 300) String> exclusions,
                                   @NotBlank @Size(max = 6000) String terms, @NotNull @Future LocalDate validUntil,
                                   @NotEmpty @Size(max = 60) List<@NotNull @Valid QuotationItemRequest> items) {
    }

    public record ComparisonCell(boolean included, @Nullable BigDecimal amountInr, @Nullable BigDecimal amount, boolean estimate) {
    }

    /** Cells are in the same order as the quotations. */
    public record ComparisonLine(ChargeCategory category, String label, List<ComparisonCell> cells) {
    }

    public record QuotationComparison(UUID inquiryId, List<QuotationView> quotations, List<ComparisonLine> lines) {
    }
}
