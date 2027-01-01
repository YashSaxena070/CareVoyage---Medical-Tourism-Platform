package com.carevoyage.common.geo;

import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** A position on the map. Five decimals are about one metre. */
@Embeddable
public record GeoPoint(@NotNull @DecimalMin("-90") @DecimalMax("90") BigDecimal latitude, @NotNull @DecimalMin("-180") @DecimalMax("180") BigDecimal longitude) {
    private static final double EARTH_DIAMETER_KM = 12_742;

    /** The straight line. Roads are longer. */
    public BigDecimal kilometresTo(GeoPoint other) {
        double fromLatitude = Math.toRadians(latitude.doubleValue());
        double toLatitude = Math.toRadians(other.latitude.doubleValue());
        double width = Math.toRadians(other.longitude.subtract(longitude).doubleValue());
        double part = Math.pow(Math.sin((toLatitude - fromLatitude) / 2), 2) + Math.cos(fromLatitude) * Math.cos(toLatitude) * Math.pow(Math.sin(width / 2), 2);
        return BigDecimal.valueOf(EARTH_DIAMETER_KM * Math.asin(Math.sqrt(part))).setScale(1, RoundingMode.HALF_UP);
    }
}
