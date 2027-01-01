package com.carevoyage.travel.entity;

import com.carevoyage.common.entity.BaseEntity;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/** Flights, visa help, SIM cards, translation and tours. */
@Getter
@Setter
@Entity
@Table(name = "travel_bookings")
public class TravelBooking extends BaseEntity {
    private UUID itineraryId;
    private UUID patientId;

    @Enumerated(EnumType.STRING)
    private TravelServiceType bookingType;

    @Enumerated(EnumType.STRING)
    private BookingStatus status = BookingStatus.REQUESTED;
    private String title;
    private String detail;
    private String providerName;
    private String confirmationCode;
    private String flightNumber;
    /** The ticket, visa or voucher among the patient's travel documents. */
    private UUID documentId;
    private Instant startsAt;
    private Instant endsAt;
    private String fromPlace;
    private String toPlace;
    private BigDecimal amountInr = BigDecimal.ZERO;
    private UUID partnerId;
    private String source = "MANUAL";
    private boolean requestedByPatient;
}
