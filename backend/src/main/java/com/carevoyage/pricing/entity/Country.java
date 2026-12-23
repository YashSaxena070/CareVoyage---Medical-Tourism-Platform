package com.carevoyage.pricing.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Getter
@Setter
@Entity
@Table(name = "countries")
public class Country extends BaseEntity {
    private String isoCode;
    private String name;
    private String currencyCode;
    private String defaultLanguage;
    private String phoneCode;
    private String timeZone;
    private boolean sourceMarket;
    private boolean active;
    private int sortOrder;
}
