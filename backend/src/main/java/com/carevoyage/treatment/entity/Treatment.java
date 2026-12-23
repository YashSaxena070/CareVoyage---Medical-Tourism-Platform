package com.carevoyage.treatment.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Entity
@Table(name = "treatments")
public class Treatment extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "specialty_id")
    private Specialty specialty;
    private String slug;
    private String name;
    private String summary;
    private String description;

    /** JSON list of {title, detail}. */
    @JdbcTypeCode(SqlTypes.JSON)
    private String processSteps = "[]";
    private String procedureDuration;
    private int hospitalStayMinDays;
    private int hospitalStayMaxDays;
    private int indiaStayMinDays;
    private int indiaStayMaxDays;

    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> includedServices = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> excludedServices = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> additionalExpenses = new ArrayList<>();
    private String medicalDisclaimer;
    private boolean popular;
    private boolean published;
}
