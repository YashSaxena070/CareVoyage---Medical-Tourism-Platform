package com.carevoyage.hospital.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "hospital_images")
public class HospitalImage extends BaseEntity {
    private UUID hospitalId;
    private String storageKey;
    private String contentType;
    private String caption;
    private int sortOrder;
}
