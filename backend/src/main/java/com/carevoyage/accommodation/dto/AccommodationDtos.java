package com.carevoyage.accommodation.dto;

import com.carevoyage.accommodation.entity.StayType;
import com.carevoyage.common.geo.GeoPoint;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public final class AccommodationDtos {
    private AccommodationDtos() {
    }

    public record AccommodationView(UUID id, String name, StayType type, String city, String address, @Nullable UUID nearHospitalId, @Nullable String nearHospitalName, @Nullable BigDecimal distanceKm,
                                    BigDecimal nightlyRateInr, int maxGuests, List<String> amenities, boolean wheelchairAccessible, boolean active, boolean demo, @Nullable GeoPoint position) {
    }

    public record AccommodationRequest(@NotBlank @Size(max = 180) String name, @NotNull StayType type, @NotBlank @Size(max = 80) String city, @NotBlank @Size(max = 300) String address,
                                       UUID nearHospitalId, @PositiveOrZero @Digits(integer = 4, fraction = 1) BigDecimal distanceKm,
                                       @NotNull @Positive @Digits(integer = 10, fraction = 2) BigDecimal nightlyRateInr, @Min(1) @Max(12) int maxGuests,
                                       @NotNull @Size(max = 20) List<@NotBlank @Size(max = 60) String> amenities, boolean wheelchairAccessible, boolean active, @Valid GeoPoint position) {
    }
}
