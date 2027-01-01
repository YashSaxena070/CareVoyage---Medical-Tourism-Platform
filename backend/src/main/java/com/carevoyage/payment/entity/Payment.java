package com.carevoyage.payment.entity;

import com.carevoyage.common.entity.BaseEntity;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/** No card data here: the gateway collects it on its own page and the platform never receives it. */
@Getter
@Setter
@Entity
@Table(name = "payments")
public class Payment extends BaseEntity {
    private String reference;
    private UUID invoiceId;
    private UUID patientId;

    @Enumerated(EnumType.STRING)
    private PaymentStatus status = PaymentStatus.CREATED;
    private BigDecimal amountInr;
    private BigDecimal refundedInr = BigDecimal.ZERO;
    private String chargeCurrency;
    private BigDecimal chargeAmount;
    private BigDecimal exchangeRate;
    private String exchangeRateProvider;
    private Instant exchangeRateAt;

    @Enumerated(EnumType.STRING)
    private PaymentProvider provider;
    private String providerOrderId;
    private String providerPaymentId;
    private String checkoutUrl;
    private String idempotencyKey;
    private String method;
    private String failureReason;
    private Instant paidAt;
    private UUID recordedBy;

    /** All supported currencies have two decimals. */
    public long getChargeAmountMinor() {
        return chargeAmount.movePointRight(2).longValueExact();
    }
}
