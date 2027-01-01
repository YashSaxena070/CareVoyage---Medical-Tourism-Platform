package com.carevoyage.payment.repository;

import com.carevoyage.payment.entity.PaymentProvider;
import com.carevoyage.payment.entity.Refund;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RefundRepository extends JpaRepository<Refund, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Refund r where r.id = :id")
    Optional<Refund> findForUpdate(@Param("id") UUID id);

    Optional<Refund> findByProviderRefundId(String refundId);

    @Query("select r from Refund r join Payment p on p.id = r.paymentId where p.provider = :provider and r.providerRefundId is not null and r.decidedAt < :before and r.status = com.carevoyage.payment.entity.RefundStatus.PROCESSING")
    List<Refund> findUnfinished(@Param("provider") PaymentProvider provider, @Param("before") Instant before, Pageable page);

    @Query("select coalesce(sum(r.amountInr), 0) from Refund r where r.paymentId = :paymentId and r.status in (com.carevoyage.payment.entity.RefundStatus.REQUESTED, com.carevoyage.payment.entity.RefundStatus.PROCESSING, com.carevoyage.payment.entity.RefundStatus.COMPLETED)")
    BigDecimal sumOpenAndCompleted(@Param("paymentId") UUID paymentId);
}
