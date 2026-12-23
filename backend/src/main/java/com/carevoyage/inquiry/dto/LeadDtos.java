package com.carevoyage.inquiry.dto;

import com.carevoyage.inquiry.entity.LeadStatus;
import com.carevoyage.inquiry.entity.LeadType;

import org.jspecify.annotations.Nullable;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;

public final class LeadDtos {
    private LeadDtos() {
    }

    /** website is a trap for form robots. People never see the field. */
    public record LeadRequest(@NotNull LeadType type, @NotBlank @Size(max = 160) String fullName, @NotBlank @Email @Size(max = 254) String email,
                              @Size(max = 32) String phone, @Size(max = 2) String countryCode, @Size(max = 120) String treatmentSlug,
                              @NotBlank @jakarta.validation.constraints.Pattern(regexp = "en|fr|de|ar") String preferredLanguage,
                              @NotBlank @Size(min = 10, max = 2000) String message, @AssertTrue(message = "Please accept the privacy policy") boolean privacyAccepted,
                              String website) {
    }

    public record LeadView(UUID id, LeadType type, String fullName, String email, @Nullable String phone, @Nullable String countryName, @Nullable String treatmentName,
                           String preferredLanguage, String message, LeadStatus status, @Nullable String staffNote, @Nullable String handledByName, Instant createdAt) {
    }

    public record LeadUpdateRequest(@NotNull LeadStatus status, @Size(max = 1000) String staffNote) {
    }
}
