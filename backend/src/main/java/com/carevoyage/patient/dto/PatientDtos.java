package com.carevoyage.patient.dto;

import com.carevoyage.auth.dto.AuthDtos;
import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.service.JourneyService.StageView;
import com.carevoyage.user.entity.User;
import com.carevoyage.verification.entity.VerificationStatus;

import org.jspecify.annotations.Nullable;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class PatientDtos {
    private PatientDtos() {
    }

    public record NewPatient(String countryCode, LocalDate dateOfBirth, String emergencyContactName,
                             String emergencyContactPhone, String emergencyContactRelation) {
    }

    public record PatientProfileView(UUID id, String patientNumber, String fullName, String email, String phone, String countryCode,
                                     String countryName, @Nullable String city, LocalDate dateOfBirth, String preferredLanguage,
                                     String preferredCurrency, String timeZone, String emergencyContactName,
                                     String emergencyContactPhone, String emergencyContactRelation, boolean whatsappOptIn,
                                     VerificationStatus verificationStatus, JourneyStage journeyStage) {
        public static PatientProfileView of(PatientProfile p) {
            User u = p.getUser();
            return new PatientProfileView(p.getId(), p.getPatientNumber(), u.getFullName(), u.getEmail(), u.getPhone(),
                    p.getCountry().getIsoCode(), p.getCountry().getName(), p.getCity(), p.getDateOfBirth(), u.getPreferredLanguage(),
                    p.getPreferredCurrency(), u.getTimeZone(), p.getEmergencyContactName(), p.getEmergencyContactPhone(),
                    p.getEmergencyContactRelation(), u.isWhatsappOptIn(), p.getVerificationStatus(), p.getJourneyStage());
        }
    }

    public record UpdateProfileRequest(
            @NotBlank @Size(max = 160) String fullName,
            @NotBlank @jakarta.validation.constraints.Pattern(regexp = AuthDtos.PHONE, message = "Enter a valid phone number") String phone,
            @NotBlank @Size(min = 2, max = 2) String countryCode,
            @Size(max = 100) String city,
            @NotNull @Past LocalDate dateOfBirth,
            @NotBlank @jakarta.validation.constraints.Pattern(regexp = "en|fr|de|ar", message = "Choose a supported language") String preferredLanguage,
            @NotBlank @jakarta.validation.constraints.Pattern(regexp = "USD|GBP|EUR|CAD|AUD|AED|SAR|INR", message = "Choose a supported currency") String preferredCurrency,
            @NotBlank @Size(max = 64) String timeZone,
            @NotBlank @Size(max = 160) String emergencyContactName,
            @NotBlank @jakarta.validation.constraints.Pattern(regexp = AuthDtos.PHONE, message = "Enter a valid phone number") String emergencyContactPhone,
            @NotBlank @Size(max = 60) String emergencyContactRelation,
            boolean whatsappOptIn) {
    }

    public record NextAction(String code, String title, String detail, String link) {
    }

    public record PatientDashboard(PatientProfileView profile, List<StageView> timeline, List<NextAction> nextActions,
                                   int openInquiries, int activeQuotations, int unpaidInvoices, @Nullable Instant nextConsultationAt,
                                   @Nullable UUID nextConsultationId, @Nullable String coordinatorName) {
    }

    public record DeletionRequest(@Size(max = 1000) String note) {
    }

    /** The obstacle says why an open deletion request cannot be completed yet. */
    public record DataRequestView(UUID id, String type, String status, @Nullable String note, Instant createdAt, @Nullable Instant handledAt,
                                  UUID patientId, String patientName, String patientNumber, @Nullable String obstacle) {
    }

    public record DataRequestDecision(@NotNull Boolean completed, @NotBlank @Size(max = 1000) String note) {
    }
}
