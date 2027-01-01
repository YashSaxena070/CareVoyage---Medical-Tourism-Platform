package com.carevoyage.travel.entity;

import com.carevoyage.common.entity.BaseEntity;
import com.carevoyage.common.geo.GeoPoint;

import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "transport_bookings")
public class TransportBooking extends BaseEntity {
    private UUID itineraryId;
    private UUID patientId;

    @Enumerated(EnumType.STRING)
    private TravelServiceType transportType;

    @Enumerated(EnumType.STRING)
    private BookingStatus status = BookingStatus.REQUESTED;
    private Instant pickupAt;
    private String pickupPlace;

    /** Where the driver waits. */
    @Embedded
    private GeoPoint position;
    private String dropPlace;
    private String flightNumber;
    private int passengers = 1;
    private boolean wheelchair;
    private String driverName;
    private String driverPhone;
    private String vehicle;
    private BigDecimal amountInr = BigDecimal.ZERO;
    private UUID partnerId;
    private boolean requestedByPatient;
    private Instant reminderSentAt;
}
