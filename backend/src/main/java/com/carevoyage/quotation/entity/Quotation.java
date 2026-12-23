package com.carevoyage.quotation.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** A price one hospital offers one patient after a medical assessment. All amounts are INR. */
@Getter
@Setter
@Entity
@Table(name = "quotations")
public class Quotation extends BaseEntity {
    private String reference;
    private UUID caseId;
    private UUID inquiryId;
    private UUID patientId;
    private UUID hospitalId;
    private UUID doctorId;
    private UUID createdBy;

    @Enumerated(EnumType.STRING)
    private QuotationStatus status = QuotationStatus.DRAFT;
    private String title;
    private BigDecimal totalInr = BigDecimal.ZERO;
    private int estimatedStayDays;
    private int estimatedRecoveryDays;

    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<String> exclusions = new ArrayList<>();
    private String terms;
    private LocalDate validUntil;
    private Instant hospitalConfirmedAt;
    private UUID hospitalConfirmedBy;
    private Instant doctorConfirmedAt;
    private UUID doctorConfirmedBy;
    private String displayCurrency;
    private BigDecimal exchangeRate;
    private String exchangeRateProvider;
    private Instant exchangeRateAt;
    private Instant sentAt;
    private Instant respondedAt;
    private String responseNote;

    @OneToMany(mappedBy = "quotation", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("sortOrder")
    private List<QuotationItem> items = new ArrayList<>();

    public boolean isProvisional() {
        return hospitalConfirmedAt == null || doctorConfirmedAt == null;
    }
}
