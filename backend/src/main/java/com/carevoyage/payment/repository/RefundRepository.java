package com.carevoyage.payment.repository;

import com.carevoyage.payment.entity.Refund;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

public interface RefundRepository extends JpaRepository<Refund, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Refund r where r.id = :id")
    Optional<Refund> findForUpdate(@Param("id") UUID id);

    Optional<Refund> findByProviderRefundId(String refundId);

    @Query("select coalesce(sum(r.amountInr), 0) from Refund r where r.paymentId = :paymentId and r.status in (com.carevoyage.payment.entity.RefundStatus.REQUESTED, com.carevoyage.payment.entity.RefundStatus.PROCESSING, com.carevoyage.payment.entity.RefundStatus.COMPLETED)")
    BigDecimal sumOpenAndCompleted(@Param("paymentId") UUID paymentId);
}
