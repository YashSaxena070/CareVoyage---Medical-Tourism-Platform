package com.carevoyage.travel.service;

import com.carevoyage.travel.dto.MapDtos.MapPlace;
import com.carevoyage.travel.dto.MapDtos.NearbyHotel;

import java.util.List;
import java.util.UUID;

public interface MapService {
    /** The hospital and its nearest airport. Empty while the hospital has no position. */
    List<MapPlace> aroundHospital(UUID hospitalId);

    /** The chosen hospital, its airport, the stays and the pickup points of one patient. */
    List<MapPlace> ofJourney(UUID patientId);

    /** Asks OpenStreetMap for hotels around a hospital. Only the position of the hospital leaves this server. */
    List<NearbyHotel> hotelsNear(UUID hospitalId);
}
