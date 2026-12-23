package com.carevoyage.doctor.dto;

import com.carevoyage.hospital.entity.ProfileStatus;

import org.jspecify.annotations.Nullable;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class DoctorDtos {
    private DoctorDtos() {
    }

    public record DoctorCard(UUID id, String slug, String fullName, String headline, String hospitalSlug, String hospitalName, String city,
                             List<String> specialties, int yearsExperience, List<String> languages, BigDecimal consultationFeeInr,
                             int consultationMinutes, @Nullable Instant nextAvailableAt, boolean featured, boolean demo) {
    }

    public record DoctorDetail(DoctorCard card, String bio, List<String> qualifications, String registrationCouncil, String registrationNumber,
                               @Nullable Instant verifiedAt, List<TreatmentLink> treatments) {
    }

    public record TreatmentLink(String slug, String name) {
    }

    public record DoctorProfileView(UUID id, UUID hospitalId, String hospitalName, String slug, String fullName, String headline, String bio,
                                    List<String> qualifications, String registrationCouncil, String registrationNumber, int yearsExperience,
                                    List<String> languages, BigDecimal consultationFeeInr, int consultationMinutes, List<String> specialtySlugs,
                                    ProfileStatus status, @Nullable String statusReason, @Nullable Instant verifiedAt, boolean featured, boolean demo,
                                    @Nullable String accountEmail, int openSlots, Instant updatedAt) {
    }

    public record DoctorRequest(@NotBlank @Size(max = 160) String fullName, @NotBlank @Size(max = 200) String headline, @NotBlank @Size(max = 4000) String bio,
                                @NotEmpty @Size(max = 12) List<@NotBlank @Size(max = 160) String> qualifications,
                                @NotBlank @Size(max = 160) String registrationCouncil, @NotBlank @Size(max = 80) String registrationNumber,
                                @Min(0) @Max(70) int yearsExperience, @NotEmpty @Size(max = 12) List<@NotBlank @Size(max = 8) String> languages,
                                @NotNull @PositiveOrZero @Digits(integer = 12, fraction = 2) BigDecimal consultationFeeInr,
                                @Min(10) @Max(120) int consultationMinutes, @NotEmpty @Size(max = 12) List<@NotBlank String> specialtySlugs, Boolean featured) {
    }
}
