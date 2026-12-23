package com.carevoyage.inquiry.entity;

import com.carevoyage.common.crypto.EncryptedString;
import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "treatment_inquiries")
public class TreatmentInquiry extends BaseEntity {
    private String reference;
    private UUID patientId;
    private UUID treatmentId;

    @Enumerated(EnumType.STRING)
    private InquiryStatus status;

    @Convert(converter = EncryptedString.class)
    private String medicalHistory;
    private UUID preferredHospitalId;
    private String preferredCity;
    private LocalDate preferredDate;
    private String preferredLanguage;

    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> missingDocuments = new ArrayList<>();
    private String agencyMessage;
    private String closedReason;
    private Instant firstConsultationAt;
}
