package com.carevoyage.travel.dto;

import com.carevoyage.common.geo.GeoPoint;

import org.jspecify.annotations.Nullable;

import java.math.BigDecimal;

public final class MapDtos {
    private MapDtos() {
    }

    public enum PlaceKind {
        HOSPITAL, AIRPORT, STAY, PICKUP
    }

    /** distanceKm is the straight line from the hospital. */
    public record MapPlace(PlaceKind kind, String name, @Nullable String detail, GeoPoint position, @Nullable BigDecimal distanceKm, boolean demo) {
    }

    /** A hotel somebody entered in OpenStreetMap. Prices and free rooms are not known there. */
    public record NearbyHotel(String name, String kind, @Nullable String address, @Nullable String phone, GeoPoint position, BigDecimal distanceKm, String mapUrl) {
    }
}
