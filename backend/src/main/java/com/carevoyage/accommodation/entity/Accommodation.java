package com.carevoyage.accommodation.entity;

import com.carevoyage.common.entity.BaseEntity;
import com.carevoyage.common.geo.GeoPoint;

import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "accommodations")
public class Accommodation extends BaseEntity {
    private String name;

    @Enumerated(EnumType.STRING)
    private StayType stayType;
    private String city;
    private String address;
    private UUID nearHospitalId;
    private BigDecimal distanceKm;

    @Embedded
    private GeoPoint position;
    private BigDecimal nightlyRateInr;
    private int maxGuests = 2;

    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> amenities = new ArrayList<>();
    private boolean wheelchairAccessible;
    private boolean active = true;

    @Column(name = "is_demo")
    private boolean demo;
}
