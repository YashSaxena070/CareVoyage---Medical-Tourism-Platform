package com.carevoyage.travel.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "travel_partners")
public class TravelPartner extends BaseEntity {
    private UUID userId;
    private String companyName;

    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> cities = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> services = new ArrayList<>();
    private boolean active = true;
}
