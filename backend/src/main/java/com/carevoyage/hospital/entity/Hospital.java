package com.carevoyage.hospital.entity;

import com.carevoyage.common.entity.BaseEntity;
import com.carevoyage.treatment.entity.Specialty;

import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "hospitals")
public class Hospital extends BaseEntity {
    private String slug;
    private String name;
    private String city;
    private String state;
    private String address;
    private String summary;
    private String description;
    private String contactEmail;
    private String contactPhone;
    private String website;
    private Integer establishedYear;
    private Integer bedCount;
    private String nearestAirport;
    private Integer airportDistanceKm;

    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> facilities = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> languages = new ArrayList<>();

    @Enumerated(EnumType.STRING)
    private ProfileStatus status = ProfileStatus.DRAFT;
    private String statusReason;
    private Instant verifiedAt;
    private UUID verifiedBy;
    private boolean featured;

    @Column(name = "is_demo")
    private boolean demo;

    @ManyToMany
    @JoinTable(name = "hospital_specialties", joinColumns = @JoinColumn(name = "hospital_id"), inverseJoinColumns = @JoinColumn(name = "specialty_id"))
    private Set<Specialty> specialties = new LinkedHashSet<>();
}
