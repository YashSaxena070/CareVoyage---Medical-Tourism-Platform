package com.carevoyage.payment.entity;

import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "refunds")
public class Refund extends BaseEntity {
    private UUID paymentId;
    private BigDecimal amountInr;
    private String reason;

    @Enumerated(EnumType.STRING)
    private RefundStatus status = RefundStatus.REQUESTED;
    private String providerRefundId;
    private UUID requestedBy;
    private UUID decidedBy;
    private Instant decidedAt;
    private String decisionNote;
    private Instant completedAt;
}
