package com.carevoyage.payment.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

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

@Getter
@Setter
@Entity
@Table(name = "invoices")
public class Invoice extends BaseEntity {
    private String invoiceNumber;
    private UUID patientId;
    private UUID quotationId;
    private UUID hospitalId;

    @Enumerated(EnumType.STRING)
    private InvoiceType invoiceType;

    @Enumerated(EnumType.STRING)
    private InvoiceStatus status = InvoiceStatus.DRAFT;
    private BigDecimal subtotalInr = BigDecimal.ZERO;
    private BigDecimal taxInr = BigDecimal.ZERO;
    private BigDecimal totalInr = BigDecimal.ZERO;
    private BigDecimal paidInr = BigDecimal.ZERO;
    private LocalDate dueDate;
    private Instant issuedAt;
    private String note;
    private UUID createdBy;

    @OneToMany(mappedBy = "invoice", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("sortOrder")
    private List<InvoiceItem> items = new ArrayList<>();

    public BigDecimal getOutstandingInr() {
        return totalInr.subtract(paidInr);
    }
}
