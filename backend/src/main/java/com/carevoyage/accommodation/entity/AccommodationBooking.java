package com.carevoyage.accommodation.entity;

import com.carevoyage.common.entity.BaseEntity;
import com.carevoyage.travel.entity.BookingStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "accommodation_bookings")
public class AccommodationBooking extends BaseEntity {
    private UUID itineraryId;
    private UUID patientId;
    private UUID accommodationId;

    @Enumerated(EnumType.STRING)
    private BookingStatus status = BookingStatus.REQUESTED;
    private LocalDate checkIn;
    private LocalDate checkOut;
    private int guests = 1;
    private boolean attendant;
    private BigDecimal nightlyRateInr;
    private BigDecimal amountInr;
    private String confirmationCode;
    private String roomType;
    private UUID partnerId;
    private boolean requestedByPatient;
}
