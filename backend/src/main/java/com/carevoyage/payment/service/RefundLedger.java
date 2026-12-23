package com.carevoyage.payment.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.Money;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.payment.entity.Payment;
import com.carevoyage.payment.entity.PaymentStatus;
import com.carevoyage.payment.entity.Refund;
import com.carevoyage.payment.entity.RefundStatus;
import com.carevoyage.payment.repository.InvoiceRepository;
import com.carevoyage.payment.repository.PaymentRepository;
import com.carevoyage.payment.repository.RefundRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;

/** Books the outcome of a refund on refund and payment in one place. */
@Component
@RequiredArgsConstructor
public class RefundLedger {
    private final RefundRepository refunds;
    private final PaymentRepository payments;
    private final InvoiceRepository invoices;
    private final PatientProfileRepository patients;
    private final NotificationService notifications;
    private final AuditService audit;
    private final Clock clock;

    @Transactional
    public void finish(Refund r, boolean success, AuthUser actor) {
        Payment p = payments.findForUpdate(r.getPaymentId()).orElseThrow();
        r.setStatus(success ? RefundStatus.COMPLETED : RefundStatus.FAILED);
        r.setCompletedAt(success ? clock.instant() : null);
        refunds.saveAndFlush(r);
        if (success) {
            p.setRefundedInr(p.getRefundedInr().add(r.getAmountInr()));
            p.setStatus(p.getRefundedInr().compareTo(p.getAmountInr()) == 0 ? PaymentStatus.REFUNDED : PaymentStatus.PARTIALLY_REFUNDED);
            payments.saveAndFlush(p);
        }
        audit.record(actor, success ? "REFUND_COMPLETED" : "REFUND_FAILED", "refund", r.getId(), p.getPatientId(), p.getReference() + ", " + Money.inr(r.getAmountInr()));
        String invoice = invoices.findById(p.getInvoiceId()).orElseThrow().getInvoiceNumber();
        notifications.notify(patients.findDetailed(p.getPatientId()).orElseThrow().getUser(), success ? NotificationType.REFUND_UPDATE : NotificationType.REFUND_DELAYED, "/patient/invoices",
                invoice, Money.inr(r.getAmountInr()));
    }
}
