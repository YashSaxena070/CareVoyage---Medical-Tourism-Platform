package com.carevoyage.quotation.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;

@Getter
@Setter
@Entity
@Table(name = "quotation_items")
public class QuotationItem extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "quotation_id")
    private Quotation quotation;

    @Enumerated(EnumType.STRING)
    private ChargeCategory category;
    private String description;
    private int quantity;
    private BigDecimal unitAmountInr;
    private BigDecimal amountInr;
    private boolean estimate;
    private int sortOrder;
}
