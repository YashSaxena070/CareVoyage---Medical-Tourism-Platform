package com.carevoyage.travel.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "travel_itineraries")
public class TravelItinerary extends BaseEntity {
    private UUID patientId;
    private LocalDate arrivalDate;
    private LocalDate departureDate;
    private String destinationCity;
    private int companions;

    @Enumerated(EnumType.STRING)
    private ItineraryStatus status = ItineraryStatus.PLANNING;
    private String note;
}
