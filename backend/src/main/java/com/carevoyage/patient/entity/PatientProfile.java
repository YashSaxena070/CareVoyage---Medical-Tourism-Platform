package com.carevoyage.patient.entity;

import com.carevoyage.common.entity.BaseEntity;
import com.carevoyage.pricing.entity.Country;
import com.carevoyage.user.entity.User;
import com.carevoyage.verification.entity.VerificationStatus;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import java.time.LocalDate;

@Getter
@Setter
@Entity
@Table(name = "patient_profiles")
public class PatientProfile extends BaseEntity {
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;
    private String patientNumber;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "country_id")
    private Country country;
    private LocalDate dateOfBirth;
    private String city;
    private String preferredCurrency;
    private String emergencyContactName;
    private String emergencyContactPhone;
    private String emergencyContactRelation;

    @Enumerated(EnumType.STRING)
    private VerificationStatus verificationStatus = VerificationStatus.NOT_SUBMITTED;

    @Enumerated(EnumType.STRING)
    private JourneyStage journeyStage = JourneyStage.REGISTRATION;
}
