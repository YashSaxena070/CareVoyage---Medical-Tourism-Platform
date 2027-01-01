package com.carevoyage.payment.repository;

import com.carevoyage.payment.entity.Payment;
import com.carevoyage.payment.entity.PaymentProvider;
import com.carevoyage.payment.entity.PaymentStatus;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PaymentRepository extends JpaRepository<Payment, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Payment p where p.id = :id")
    Optional<Payment> findForUpdate(@Param("id") UUID id);

    Optional<Payment> findByProviderOrderId(String orderId);

    Optional<Payment> findByProviderPaymentId(String paymentId);

    Optional<Payment> findByPatientIdAndIdempotencyKey(UUID patientId, String key);

    List<Payment> findByInvoiceIdAndStatus(UUID invoiceId, PaymentStatus status);

    List<Payment> findByProviderAndStatusInAndCreatedAtBefore(PaymentProvider provider, Collection<PaymentStatus> statuses, Instant before, Pageable page);
}
