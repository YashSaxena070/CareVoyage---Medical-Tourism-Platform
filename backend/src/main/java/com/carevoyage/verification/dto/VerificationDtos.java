package com.carevoyage.verification.dto;

import com.carevoyage.medicaldocument.dto.DocumentDtos.DocumentView;
import com.carevoyage.verification.entity.VerificationStatus;

import org.jspecify.annotations.Nullable;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class VerificationDtos {
    private VerificationDtos() {
    }

    public record VerificationEventView(@Nullable VerificationStatus from, VerificationStatus to, @Nullable String note, @Nullable String actor, Instant at) {
    }

    /** What the patient sees. This is an identity check and says nothing about medical suitability. */
    public record PatientVerification(VerificationStatus status, @Nullable Instant submittedAt, @Nullable Instant reviewedAt, @Nullable String rejectionReason,
                                      @Nullable String resubmissionInstructions, List<String> missingDocuments, List<DocumentView> identityDocuments,
                                      boolean canSubmit, List<VerificationEventView> history) {
    }

    public record VerificationRow(UUID id, UUID patientId, String patientName, String patientNumber, String countryName, VerificationStatus status,
                                  @Nullable Instant submittedAt, int attempt, @Nullable String reviewerName, int documentCount) {
    }

    public record VerificationDetail(VerificationRow summary, String email, String phone, LocalDate dateOfBirth, @Nullable String rejectionReason,
                                     @Nullable String resubmissionInstructions, List<String> missingDocuments, List<DocumentView> documents,
                                     List<VerificationEventView> history) {
    }

    public record RejectRequest(@NotBlank @Size(max = 1000) String reason) {
    }

    public record ResubmissionRequest(@NotBlank @Size(max = 1000) String instructions,
                                      @NotNull @Size(max = 10) List<@NotBlank @Size(max = 120) String> missingDocuments) {
    }
}
