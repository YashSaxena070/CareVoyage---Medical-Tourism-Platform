package com.carevoyage.travel.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.travel.dto.TravelDtos.BookingStatusRequest;
import com.carevoyage.travel.dto.TravelDtos.DriverRequest;
import com.carevoyage.travel.dto.TravelDtos.PartnerBooking;
import com.carevoyage.travel.entity.BookingKind;

import java.util.List;
import java.util.UUID;

/** The travel partner's view. It never touches medical or identity data. */
public interface PartnerBookingService {
    List<PartnerBooking> bookings(AuthUser me, boolean open);

    void changeStatus(AuthUser me, BookingKind kind, UUID id, BookingStatusRequest request);

    void assignDriver(AuthUser me, UUID transportId, DriverRequest request);
}
