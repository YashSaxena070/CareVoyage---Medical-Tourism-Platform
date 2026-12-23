package com.carevoyage.pricing.entity;

import com.carevoyage.common.entity.BaseEntity;
import com.carevoyage.treatment.entity.Treatment;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
@Entity
@Table(name = "treatment_benchmarks")
public class TreatmentBenchmark extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "treatment_id")
    private Treatment treatment;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "country_id")
    private Country country;
    private BigDecimal amountMin;
    private BigDecimal amountMax;
    private String currencyCode;
    private String sourceName;
    private String sourceUrl;

    @Enumerated(EnumType.STRING)
    private Reliability reliability;
    private LocalDate lastVerifiedOn;
    private String notes;

    @Column(name = "is_demo")
    private boolean demo;
}
