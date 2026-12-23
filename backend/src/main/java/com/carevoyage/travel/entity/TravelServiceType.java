package com.carevoyage.travel.entity;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/** Everything a patient can ask for. Each one is stored as a service, a transfer or a stay. */
@Getter
@RequiredArgsConstructor
public enum TravelServiceType {
    FLIGHT(BookingKind.SERVICE, "Flight assistance"), VISA(BookingKind.SERVICE, "Medical visa assistance"), SIM_CARD(BookingKind.SERVICE, "Local SIM card"),
    TRANSLATION(BookingKind.SERVICE, "Translation"), TOURISM(BookingKind.SERVICE, "Tour after medical clearance"), OTHER(BookingKind.SERVICE, "Other help"),
    AIRPORT_PICKUP(BookingKind.TRANSPORT, "Airport pickup"), AIRPORT_DROP(BookingKind.TRANSPORT, "Airport drop-off"),
    HOSPITAL_TRANSFER(BookingKind.TRANSPORT, "Hospital transfer"), PRIVATE_CAR(BookingKind.TRANSPORT, "Private car"), STAY(BookingKind.STAY, "Accommodation");

    private final BookingKind kind;
    private final String label;
}
