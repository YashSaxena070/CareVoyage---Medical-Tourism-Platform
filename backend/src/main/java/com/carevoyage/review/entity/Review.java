package com.carevoyage.review.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "reviews")
public class Review extends BaseEntity {
    private UUID patientId;
    private UUID hospitalId;
    private UUID treatmentId;
    private UUID countryId;
    private String displayName;
    private int rating;
    private String title;
    private String body;
    private boolean publishConsent;

    @Enumerated(EnumType.STRING)
    private ReviewStatus status = ReviewStatus.PENDING;
    private UUID moderatedBy;
    private Instant moderatedAt;

    @Column(name = "is_demo")
    private boolean demo;
}
