package com.carevoyage.travel.dto;

import com.carevoyage.common.geo.GeoPoint;
import com.carevoyage.travel.dto.MapDtos.MapPlace;
import com.carevoyage.travel.entity.BookingKind;
import com.carevoyage.travel.entity.BookingStatus;
import com.carevoyage.travel.entity.ItineraryStatus;
import com.carevoyage.travel.entity.TravelServiceType;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class TravelDtos {
    private TravelDtos() {
    }

    /** One line of the journey. Fields that do not apply to a kind stay empty. */
    public record ItineraryEntry(BookingKind kind, UUID id, TravelServiceType type, String label, BookingStatus status, String title, @Nullable String detail, @Nullable Instant startsAt, @Nullable Instant endsAt,
                                 @Nullable LocalDate checkIn, @Nullable LocalDate checkOut, @Nullable String fromPlace, @Nullable String toPlace, @Nullable String flightNumber, Integer passengers, boolean wheelchair, @Nullable String driverName,
                                 @Nullable String driverPhone, @Nullable String vehicle, @Nullable String providerName, @Nullable String confirmationCode, @Nullable BigDecimal amountInr, boolean requestedByPatient, @Nullable UUID partnerId,
                                 @Nullable String partnerName, @Nullable UUID accommodationId, @Nullable String address, Integer guests, boolean attendant, @Nullable GeoPoint position,
                                 @Nullable UUID documentId, @Nullable String roomType) {
    }

    public record ItineraryView(UUID patientId, @Nullable LocalDate arrivalDate, @Nullable LocalDate departureDate, @Nullable String destinationCity, int companions, ItineraryStatus status, @Nullable String note,
                                List<ItineraryEntry> entries, BigDecimal confirmedTotalInr, boolean tourismCleared, List<MapPlace> places) {
    }

    public record PlanRequest(LocalDate arrivalDate, LocalDate departureDate, @Size(max = 80) String destinationCity, @Min(0) @Max(10) int companions,
                              @NotNull ItineraryStatus status, @Size(max = 1000) String note) {
    }

    /** What a patient asks for. The coordinator turns it into a booking. */
    public record TravelRequest(@NotNull TravelServiceType type, @Size(max = 1000) String note, Instant startsAt, @Size(max = 160) String fromPlace, @Size(max = 160) String toPlace,
                                @Size(max = 20) String flightNumber, @Min(1) @Max(12) Integer passengers, boolean wheelchair, UUID accommodationId, LocalDate checkIn, LocalDate checkOut,
                                boolean attendant) {
    }

    public record ServiceBookingRequest(@NotNull TravelServiceType type, @NotNull BookingStatus status, @NotBlank @Size(max = 200) String title, @Size(max = 1000) String detail,
                                        @Size(max = 160) String providerName, @Size(max = 80) String confirmationCode, Instant startsAt, Instant endsAt, @Size(max = 160) String fromPlace,
                                        @Size(max = 160) String toPlace, @NotNull @PositiveOrZero @Digits(integer = 10, fraction = 2) BigDecimal amountInr, UUID partnerId, @Size(max = 20) String flightNumber,
                                        UUID documentId) {
    }

    public record TransportRequest(@NotNull TravelServiceType type, @NotNull BookingStatus status, @NotNull Instant pickupAt, @NotBlank @Size(max = 200) String pickupPlace,
                                   @NotBlank @Size(max = 200) String dropPlace, @Size(max = 20) String flightNumber, @Min(1) @Max(12) int passengers, boolean wheelchair,
                                   @Size(max = 160) String driverName, @Size(max = 32) String driverPhone, @Size(max = 120) String vehicle,
                                   @NotNull @PositiveOrZero @Digits(integer = 10, fraction = 2) BigDecimal amountInr, UUID partnerId, @Valid GeoPoint position) {
    }

    public record StayRequest(@NotNull UUID accommodationId, @NotNull BookingStatus status, @NotNull LocalDate checkIn, @NotNull LocalDate checkOut, @Min(1) @Max(12) int guests,
                              boolean attendant, @PositiveOrZero @Digits(integer = 10, fraction = 2) BigDecimal nightlyRateInr, @Size(max = 80) String confirmationCode, UUID partnerId,
                              @Size(max = 60) String roomType) {
    }

    public record PartnerView(UUID id, String companyName, @Nullable String contactName, List<String> cities, List<String> services, boolean active, int openBookings) {
    }

    public record TravelBoardRow(BookingKind kind, UUID id, String label, BookingStatus status, UUID patientId, String patientName, @Nullable Instant startsAt, @Nullable LocalDate checkIn, @Nullable String place,
                                 @Nullable String partnerName, boolean requestedByPatient) {
    }

    /** Only what a driver or a hotel needs. No patient number, no treatment, no records. */
    public record PartnerBooking(BookingKind kind, UUID id, String label, BookingStatus status, String guestName, @Nullable String guestPhone, @Nullable Instant startsAt, @Nullable Instant endsAt, @Nullable LocalDate checkIn,
                                 @Nullable LocalDate checkOut, @Nullable String fromPlace, @Nullable String toPlace, @Nullable String flightNumber, Integer guests, boolean wheelchair, @Nullable String detail, @Nullable String driverName,
                                 @Nullable String driverPhone, @Nullable String vehicle, @Nullable String confirmationCode, @Nullable BigDecimal amountInr) {
    }

    public record BookingStatusRequest(@NotNull BookingStatus status, @Size(max = 80) String confirmationCode, @Size(max = 400) String note) {
    }

    public record DriverRequest(@NotBlank @Size(max = 160) String driverName, @NotBlank @Size(max = 32) String driverPhone, @NotBlank @Size(max = 120) String vehicle) {
    }
}
