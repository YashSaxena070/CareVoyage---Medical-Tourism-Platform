package com.carevoyage.ai.dto;

import com.carevoyage.ai.entity.ExtractionStatus;
import com.carevoyage.hospital.dto.HospitalDtos.HospitalCard;
import com.carevoyage.medicaldocument.entity.DocumentType;

import org.jspecify.annotations.Nullable;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class AiDtos {
    public static final String DISCLAIMER = "Information only, written with automated tools. It is not medical advice and can contain mistakes.";

    private AiDtos() {
    }

    public enum TurnRole {
        USER, ASSISTANT
    }

    public record AssistantTurn(@NotNull TurnRole role, @NotBlank @Size(max = 1500) String text) {
    }

    public record AssistantRequest(@NotEmpty @Size(max = 12) List<@NotNull @Valid AssistantTurn> messages, @NotBlank @Size(max = 8) String language) {
    }

    public record SuggestedLink(String label, String href) {
    }

    /** generated is false when the text comes from fixed rules instead of a language model. */
    public record AssistantAnswer(String answer, List<SuggestedLink> links, boolean generated, String disclaimer) {
    }

    public record DiscoveryRequest(@NotBlank @Size(max = 600) String query, @NotBlank @Size(max = 8) String language) {
    }

    public record DiscoveryAnswer(String explanation, @Nullable String treatmentSlug, @Nullable String treatmentName, @Nullable String city, List<HospitalCard> hospitals, boolean generated, String disclaimer) {
    }

    public record CostQuestion(@NotBlank @Size(max = 120) String treatment, @Size(max = 2) String country, @Size(max = 3) String currency, @Size(max = 140) String hospital,
                               @Min(0) @Max(6) int companions, @NotBlank @Size(max = 8) String language) {
    }

    public record CostExplanation(String text, boolean generated, String disclaimer) {
    }

    public record ExtractedField(String code, String label, String value) {
    }

    public record ExtractionResult(String detectedType, BigDecimal confidence, List<ExtractedField> fields, List<String> summary, List<String> warnings, Integer pages) {
    }

    public record ExtractionView(UUID documentId, ExtractionStatus status, @Nullable ExtractionResult result, @Nullable String error, boolean generated, @Nullable String engine, Instant createdAt, String disclaimer) {
    }

    public enum ChecklistState {
        PRESENT, OUTDATED, MISSING
    }

    public record ChecklistItem(String label, DocumentType type, ChecklistState state, @Nullable LocalDate documentDate, Integer maxAgeDays) {
    }

    public record InquiryChecklist(UUID inquiryId, String reference, String treatment, List<ChecklistItem> items, int missing) {
    }

    public enum DraftPurpose {
        DOCUMENTS_MISSING, INQUIRY_UPDATE, CONSULTATION, QUOTATION, TRAVEL_PLAN, PAYMENT_REMINDER, FOLLOW_UP, GENERAL
    }

    public record DraftRequest(@NotNull UUID patientId, @NotNull DraftPurpose purpose, @Size(max = 600) String note, @Size(max = 8) String language) {
    }

    /** A proposal. The coordinator edits and sends it. */
    public record DraftView(String body, String language, boolean generated, String disclaimer) {
    }
}
