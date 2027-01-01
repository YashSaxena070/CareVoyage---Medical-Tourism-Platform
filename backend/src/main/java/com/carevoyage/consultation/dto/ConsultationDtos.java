package com.carevoyage.consultation.dto;

import com.carevoyage.consultation.entity.AssessmentOutcome;
import com.carevoyage.consultation.entity.ConsultationSlot;
import com.carevoyage.consultation.entity.ConsultationStatus;
import com.carevoyage.consultation.entity.FollowUpStatus;
import com.carevoyage.consultation.entity.SlotStatus;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class ConsultationDtos {
    private ConsultationDtos() {
    }

    public record SlotView(UUID id, Instant startsAt, Instant endsAt, SlotStatus status) {
        public static SlotView of(ConsultationSlot s) {
            return new SlotView(s.getId(), s.getStartsAt(), s.getEndsAt(), s.getStatus());
        }
    }

    /** Creates back-to-back slots of the doctor's usual length between the two times. */
    public record SlotRequest(@NotNull Instant from, @NotNull Instant until) {
    }

    /** Clinical texts are empty for agency staff, who only need the planning figures. */
    public record AssessmentView(AssessmentOutcome outcome, @Nullable String clinicalSummary, @Nullable String proposedPlan, @Nullable String requiredTests, @Nullable String followUpInstructions,
                                 Integer estimatedStayDays, Integer estimatedRecoveryDays, boolean tourismClearance, @Nullable Instant issuedAt) {
    }

    public record ConsultationView(UUID id, UUID caseId, UUID inquiryId, String reference, String treatmentName, String treatmentSlug, UUID patientId, String patientName,
                                   String hospitalName, String hospitalSlug, UUID doctorId, String doctorName, ConsultationStatus status, String language,
                                   boolean interpreterRequired, @Nullable String noteToPatient, BigDecimal feeInr, @Nullable Instant scheduledStart, @Nullable Instant scheduledEnd,
                                   @Nullable Instant joinableFrom, boolean joinable, @Nullable String cancelReason, List<SlotView> offeredSlots, @Nullable AssessmentView assessment) {
    }

    public record ProposeConsultationRequest(@NotEmpty @Size(max = 8) List<@NotNull UUID> slotIds,
                                             @NotBlank @jakarta.validation.constraints.Pattern(regexp = "[a-z]{2}", message = "Choose a language") String language,
                                             boolean interpreterRequired, @Size(max = 600) String noteToPatient) {
    }

    public record SelectSlotRequest(@NotNull UUID slotId) {
    }

    /** The reason stays on the platform. The patient only hears about the new time. */
    public record RescheduleRequest(@NotNull UUID slotId, @NotBlank @Size(max = 400) String reason) {
    }

    public record JoinLink(String url, @Nullable Instant closesAt) {
    }

    public record AssessmentRequest(@NotNull AssessmentOutcome outcome, @NotBlank @Size(max = 6000) String clinicalSummary, @NotBlank @Size(max = 6000) String proposedPlan,
                                    @Size(max = 3000) String requiredTests, @Size(max = 3000) String followUpInstructions,
                                    @Min(0) @Max(180) Integer estimatedStayDays, @Min(0) @Max(365) Integer estimatedRecoveryDays, boolean tourismClearance) {
    }

    public record FollowUpView(UUID id, UUID patientId, String patientName, String title, String instructions, Instant dueAt, FollowUpStatus status,
                               @Nullable String patientResponse, @Nullable Instant respondedAt, boolean needsAttention, @Nullable String createdByName, @Nullable String doctorName) {
    }

    public record FollowUpRequest(@NotBlank @Size(max = 200) String title, @NotBlank @Size(max = 4000) String instructions, @NotNull @Future Instant dueAt) {
    }

    public record FollowUpAnswer(@NotBlank @Size(max = 4000) String response, boolean needsAttention) {
    }
}
