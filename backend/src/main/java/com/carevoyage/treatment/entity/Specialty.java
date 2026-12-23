package com.carevoyage.treatment.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Getter
@Setter
@Entity
@Table(name = "specialties")
public class Specialty extends BaseEntity {
    private String slug;
    private String name;
    private String description;
    private int sortOrder;
}
