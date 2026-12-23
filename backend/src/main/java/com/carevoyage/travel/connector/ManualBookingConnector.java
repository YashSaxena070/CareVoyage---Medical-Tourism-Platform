package com.carevoyage.travel.connector;

import com.carevoyage.travel.connector.BookingConnector.Reservation;
import com.carevoyage.travel.entity.TravelBooking;
import com.carevoyage.travel.entity.TravelServiceType;

import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/** The coordinator books outside the platform and enters the confirmation code. */
@Component
@Order(Ordered.LOWEST_PRECEDENCE)
public class ManualBookingConnector implements BookingConnector {
    @Override
    public boolean supports(TravelServiceType type) {
        return true;
    }

    @Override
    public Reservation reserve(TravelBooking booking) {
        return new Reservation("MANUAL", booking.getConfirmationCode());
    }
}
