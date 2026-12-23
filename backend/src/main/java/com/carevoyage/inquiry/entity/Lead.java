package com.carevoyage.inquiry.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.util.UUID;

/** An enquiry from the public website, before the person has an account. */
@Getter
@Setter
@Entity
@Table(name = "leads")
public class Lead extends BaseEntity {
    @Enumerated(EnumType.STRING)
    private LeadType leadType;
    private String fullName;
    private String email;
    private String phone;
    private UUID countryId;
    private UUID treatmentId;
    private String preferredLanguage;
    private String message;

    @Enumerated(EnumType.STRING)
    private LeadStatus status = LeadStatus.NEW;
    private UUID handledBy;
    private String staffNote;
}
