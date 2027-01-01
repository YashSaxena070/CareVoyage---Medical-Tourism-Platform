package com.carevoyage.patient.dto;

import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.JourneyStatus;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class JourneyDtos {
    private JourneyDtos() {
    }

    /** The state is DONE, CURRENT or UPCOMING. */
    public record StageView(JourneyStage stage, String state, @Nullable Instant reachedAt) {
    }

    /** What the patient sees. Reasons and names of staff are not part of it. */
    public record JourneyView(String caseId, JourneyStage currentStage, JourneyStatus status, Instant stageSince, @Nullable LocalDate expectedArrivalDate,
                              @Nullable LocalDate expectedDepartureDate, @Nullable LocalDate completionDate, List<StageView> stages) {
    }

    /** Without updatedBy, the platform moved the journey on its own. */
    public record JourneyChange(@Nullable JourneyStage previousStage, JourneyStage newStage, JourneyStatus status, @Nullable String updatedBy, String reason, Instant changedAt) {
    }

    /** What the agency sees. Late means that the stage takes longer than planned in the settings. */
    public record JourneyDetail(JourneyView journey, List<JourneyChange> history, List<JourneyStage> allowedStages, boolean datesFromTravelPlan, boolean late) {
    }

    public record JourneyUpdate(@NotNull JourneyStage stage, @NotNull JourneyStatus status, LocalDate expectedArrivalDate, LocalDate expectedDepartureDate,
                                @NotBlank @Size(max = 300) String reason) {
    }
}
