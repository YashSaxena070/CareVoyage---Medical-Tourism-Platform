package com.carevoyage.inquiry.dto;

import com.carevoyage.inquiry.entity.CaseStatus;
import com.carevoyage.inquiry.entity.InquiryStatus;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DocumentView;
import com.carevoyage.verification.entity.VerificationStatus;

import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class InquiryDtos {
    private InquiryDtos() {
    }

    public record InquirySummary(UUID id, String reference, String treatmentName, String treatmentSlug, InquiryStatus status, Instant createdAt,
                                 Instant updatedAt, UUID patientId, String patientName, String patientNumber, String countryName,
                                 VerificationStatus verificationStatus, @Nullable String coordinatorName, int hospitalCount) {
    }

    public record InquiryCaseView(UUID id, UUID hospitalId, String hospitalSlug, String hospitalName, String city, CaseStatus status, @Nullable String doctorName,
                                  @Nullable Instant forwardedAt, @Nullable Instant respondedAt, @Nullable String declineReason, boolean consentActive, @Nullable Instant admittedAt, @Nullable Instant dischargedAt) {
    }

    public record InquiryDetail(InquirySummary summary, @Nullable String medicalHistory, @Nullable String preferredHospitalName, @Nullable String preferredCity, @Nullable LocalDate preferredDate,
                                String preferredLanguage, List<String> missingDocuments, @Nullable String agencyMessage, @Nullable String closedReason,
                                List<DocumentView> documents, List<InquiryCaseView> cases) {
    }

    public record InquiryRequest(@NotBlank String treatmentSlug, @NotBlank @Size(min = 20, max = 8000) String medicalHistory, String preferredHospitalSlug,
                                 @Size(max = 80) String preferredCity, @FutureOrPresent LocalDate preferredDate,
                                 @NotBlank @jakarta.validation.constraints.Pattern(regexp = "[a-z]{2}", message = "Choose a language") String preferredLanguage,
                                 @NotNull @Size(max = 30) List<@NotNull UUID> documentIds) {
    }

    public record DocumentIdsRequest(@NotEmpty @Size(max = 30) List<@NotNull UUID> documentIds) {
    }

    public record ConsentDecision(@NotNull @Size(max = 10) List<@NotNull UUID> hospitalIds) {
    }

    public record ReasonRequest(@NotBlank @Size(max = 500) String reason) {
    }

    public record MissingDocumentsRequest(@NotEmpty @Size(max = 15) List<@NotBlank @Size(max = 160) String> missingDocuments, @NotBlank @Size(max = 1000) String message) {
    }

    public record ProposeHospitalsRequest(@NotEmpty @Size(max = 5) List<@NotNull UUID> hospitalIds, @Size(max = 1000) String message) {
    }

    public record CaseRow(UUID id, UUID inquiryId, String reference, String treatmentName, String patientName, String countryName, CaseStatus status,
                          @Nullable UUID doctorId, @Nullable String doctorName, @Nullable Instant forwardedAt, @Nullable LocalDate preferredDate, String preferredLanguage, boolean consentActive) {
    }

    /** Medical fields are empty as soon as the patient withdraws consent. */
    public record CaseDetail(CaseRow summary, @Nullable String patientNumber, Integer patientAge, @Nullable String medicalHistory, List<DocumentView> documents, @Nullable Instant respondedAt,
                             @Nullable String declineReason, @Nullable Instant admittedAt, @Nullable Instant treatmentStartedAt, @Nullable Instant dischargedAt) {
    }

    public record AcceptCaseRequest(@NotNull UUID doctorId) {
    }
}
