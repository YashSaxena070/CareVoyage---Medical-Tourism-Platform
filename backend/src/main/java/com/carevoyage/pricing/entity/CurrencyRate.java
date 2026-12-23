package com.carevoyage.pricing.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;

@Getter
@Setter
@Entity
@Table(name = "currency_rates")
public class CurrencyRate extends BaseEntity {
    private String baseCurrency = "INR";
    private String quoteCurrency;
    private BigDecimal rate;
    private String provider;
    private Instant fetchedAt;
}
