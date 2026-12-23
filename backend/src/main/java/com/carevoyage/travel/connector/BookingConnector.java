package com.carevoyage.travel.connector;

import com.carevoyage.travel.entity.TravelBooking;
import com.carevoyage.travel.entity.TravelServiceType;

/**
 * Extension point for external travel systems (flights, hotels, transfers). A connector receives a booking when the agency
 * confirms it and returns the provider's confirmation. The first version works by hand.
 */
public interface BookingConnector {
    record Reservation(String source, String confirmationCode) {
    }

    boolean supports(TravelServiceType type);

    Reservation reserve(TravelBooking booking);
}
