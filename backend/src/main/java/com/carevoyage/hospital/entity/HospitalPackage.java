package com.carevoyage.hospital.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Indicative price range of one hospital for one treatment. Never a quotation. */
@Getter
@Setter
@Entity
@Table(name = "hospital_treatments")
public class HospitalPackage extends BaseEntity {
    private UUID hospitalId;
    private UUID treatmentId;
    private String packageName;
    private String description;
    private BigDecimal priceMinInr;
    private BigDecimal priceMaxInr;
    private int stayDays;

    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> included = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> excluded = new ArrayList<>();

    @Enumerated(EnumType.STRING)
    private PriceSource priceSource;
    private LocalDate lastVerifiedOn;

    @Enumerated(EnumType.STRING)
    private PackageStatus status;

    @Column(name = "is_demo")
    private boolean demo;
}
