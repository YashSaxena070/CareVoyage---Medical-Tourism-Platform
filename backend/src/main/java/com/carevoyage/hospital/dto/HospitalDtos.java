package com.carevoyage.hospital.dto;

import com.carevoyage.common.geo.GeoPoint;
import com.carevoyage.doctor.dto.DoctorDtos.DoctorCard;
import com.carevoyage.hospital.entity.AccreditationStatus;
import com.carevoyage.hospital.entity.PackageStatus;
import com.carevoyage.hospital.entity.PriceSource;
import com.carevoyage.hospital.entity.ProfileStatus;
import com.carevoyage.travel.dto.MapDtos.MapPlace;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class HospitalDtos {
    private HospitalDtos() {
    }

    public record HospitalCard(UUID id, String slug, String name, String city, String state, String summary, List<String> specialties,
                               List<String> accreditations, Integer bedCount, Integer establishedYear, @Nullable String nearestAirport,
                               Integer airportDistanceKm, List<String> languages, int doctorCount, int packageCount, boolean featured,
                               boolean demo, @Nullable Instant verifiedAt, @Nullable UUID coverImageId) {
    }

    public record HospitalDetail(HospitalCard card, String description, String address, String contactEmail, String contactPhone, @Nullable String website,
                                 List<String> facilities, List<AccreditationView> accreditations, List<PackageView> packages,
                                 List<DoctorCard> doctors, List<ImageView> images, List<MapPlace> places) {
    }

    public record ImageView(UUID id, @Nullable String caption) {
    }

    public record AccreditationView(UUID id, UUID hospitalId, String hospitalName, String body, String certificateNumber, LocalDate validFrom,
                                    LocalDate validUntil, AccreditationStatus status, @Nullable Instant verifiedAt) {
    }

    public record PackageView(UUID id, UUID hospitalId, String hospitalSlug, String hospitalName, String hospitalCity, String treatmentSlug,
                              String treatmentName, String packageName, String description, BigDecimal priceMinInr, BigDecimal priceMaxInr,
                              int stayDays, List<String> included, List<String> excluded, PriceSource priceSource, @Nullable LocalDate lastVerifiedOn,
                              PackageStatus status, boolean demo) {
    }

    /** What hospital staff and administrators see and edit. */
    public record HospitalProfileView(UUID id, String slug, String name, String city, String state, String address, String summary, String description,
                                      String contactEmail, String contactPhone, @Nullable String website, Integer establishedYear, Integer bedCount,
                                      @Nullable String nearestAirport, Integer airportDistanceKm, List<String> facilities, List<String> languages,
                                      List<String> specialtySlugs, ProfileStatus status, @Nullable String statusReason, @Nullable Instant verifiedAt, boolean featured,
                                      boolean demo, int doctorCount, int packageCount, int staffCount, Instant updatedAt, List<ImageView> images, @Nullable GeoPoint position) {
    }

    public record HospitalRequest(@NotBlank @Size(max = 180) String name, @NotBlank @Size(max = 80) String city, @NotBlank @Size(max = 80) String state,
                                  @NotBlank @Size(max = 300) String address, @NotBlank @Size(max = 400) String summary,
                                  @NotBlank @Size(max = 6000) String description, @NotBlank @Email @Size(max = 254) String contactEmail,
                                  @NotBlank @Size(max = 32) String contactPhone,
                                  @Size(max = 300) @jakarta.validation.constraints.Pattern(regexp = "^$|https?://.+", message = "Enter a full web address") String website,
                                  @Min(1800) @Max(2100) Integer establishedYear, @Min(1) @Max(20000) Integer bedCount,
                                  @Size(max = 120) String nearestAirport, @Min(0) @Max(1000) Integer airportDistanceKm,
                                  @NotNull @Size(max = 40) List<@NotBlank @Size(max = 120) String> facilities,
                                  @NotEmpty @Size(max = 20) List<@NotBlank @Size(max = 8) String> languages,
                                  @NotEmpty @Size(max = 12) List<@NotBlank String> specialtySlugs, Boolean featured, @Valid GeoPoint position) {
    }

    public record AccreditationRequest(@NotBlank @Size(max = 120) String body, @NotBlank @Size(max = 120) String certificateNumber,
                                       @NotNull LocalDate validFrom, @NotNull LocalDate validUntil) {
    }

    public record PackageRequest(@NotBlank String treatmentSlug, @NotBlank @Size(max = 160) String packageName,
                                 @NotBlank @Size(max = 600) String description,
                                 @NotNull @Positive @Digits(integer = 12, fraction = 2) BigDecimal priceMinInr,
                                 @NotNull @Positive @Digits(integer = 12, fraction = 2) BigDecimal priceMaxInr, @Min(0) @Max(180) int stayDays,
                                 @NotNull @Size(max = 20) List<@NotBlank @Size(max = 200) String> included,
                                 @NotNull @Size(max = 20) List<@NotBlank @Size(max = 200) String> excluded) {
    }

    /** reason is required for a rejection or suspension. */
    public record DecisionRequest(@Size(max = 500) String reason) {
    }
}
