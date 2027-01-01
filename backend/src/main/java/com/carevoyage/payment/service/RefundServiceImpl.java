package com.carevoyage.payment.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.Money;
import com.carevoyage.common.util.States;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.payment.dto.PaymentDtos.RefundRequest;
import com.carevoyage.payment.dto.PaymentDtos.RefundView;
import com.carevoyage.payment.entity.Payment;
import com.carevoyage.payment.entity.PaymentProvider;
import com.carevoyage.payment.entity.PaymentStatus;
import com.carevoyage.payment.entity.Refund;
import com.carevoyage.payment.entity.RefundStatus;
import com.carevoyage.payment.gateway.PaymentGateway;
import com.carevoyage.payment.gateway.PaymentGateways;
import com.carevoyage.payment.repository.PaymentRepository;
import com.carevoyage.payment.repository.RefundRepository;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RefundServiceImpl implements RefundService {
    private static final String SELECT = "SELECT r.*, p.reference, p.patient_id, i.invoice_number, u.full_name, ru.full_name AS requester, du.full_name AS decider";
    private static final String FROM = """
             FROM refunds r JOIN payments p ON p.id = r.payment_id JOIN invoices i ON i.id = p.invoice_id JOIN patient_profiles pp ON pp.id = p.patient_id JOIN users u ON u.id = pp.user_id
            JOIN users ru ON ru.id = r.requested_by LEFT JOIN users du ON du.id = r.decided_by""";

    private final RefundRepository refunds;
    private final PaymentRepository payments;
    private final PaymentGateways gateways;
    private final RefundLedger ledger;
    private final UserRepository users;
    private final NotificationService notifications;
    private final AccessPolicy policy;
    private final AuditService audit;
    private final PagedQuery paged;
    private final JdbcClient jdbc;
    private final Clock clock;

    @Override
    @Transactional
    public RefundView request(AuthUser me, RefundRequest r) {
        Payment p = payments.findForUpdate(r.paymentId()).filter(x -> policy.canAccessPatient(me, x.getPatientId())).orElseThrow(() -> ApiException.notFound("The payment"));
        States.require(p.getStatus(), PaymentStatus.CAPTURED, PaymentStatus.PARTIALLY_REFUNDED);
        BigDecimal available = p.getAmountInr().subtract(refunds.sumOpenAndCompleted(p.getId()));
        if (r.amountInr().compareTo(available) > 0) {
            throw ApiException.badRequest("TOO_MUCH", "At most " + Money.inr(available) + " can still be refunded.");
        }
        Refund refund = new Refund();
        refund.setPaymentId(p.getId());
        refund.setAmountInr(Money.rounded(r.amountInr()));
        refund.setReason(r.reason().trim());
        refund.setRequestedBy(me.id());
        refunds.saveAndFlush(refund);
        audit.record(me, "REFUND_REQUESTED", "refund", refund.getId(), p.getPatientId(), p.getReference() + ", " + Money.inr(refund.getAmountInr()) + ": " + refund.getReason());
        notifications.notifyAll(users.findActiveByRole(RoleCode.SUPER_ADMIN), NotificationType.STAFF_APPROVAL_WAITING, "/admin/refunds", p.getReference(), "Refund of " + Money.inr(refund.getAmountInr()) + " needs a decision.");
        return view(refund.getId());
    }

    @Override
    @Transactional
    public RefundView approve(AuthUser admin, UUID id, String note) {
        Refund r = lock(id);
        if (r.getRequestedBy().equals(admin.id()) && users.findActiveByRole(RoleCode.SUPER_ADMIN).size() > 1) {
            throw ApiException.conflict("SECOND_PERSON_REQUIRED", "Another administrator has to approve a refund you requested yourself.");
        }
        Payment p = payments.findById(r.getPaymentId()).orElseThrow();
        decide(r, admin, note, RefundStatus.PROCESSING);
        audit.record(admin, "REFUND_APPROVED", "refund", id, p.getPatientId(), p.getReference() + ", " + Money.inr(r.getAmountInr()) + ": " + note.trim());
        if (p.getProvider() == PaymentProvider.OFFLINE) {
            // The agency sends the money back by bank transfer
            ledger.finish(r, true, admin);
        } else {
            long minor = p.getAmountInr().compareTo(r.getAmountInr()) == 0 ? p.getChargeAmountMinor() : Money.rounded(r.getAmountInr().multiply(p.getExchangeRate())).movePointRight(2).longValueExact();
            PaymentGateway.GatewayRefund result = gateways.of(p.getProvider()).refund(p.getProviderPaymentId(), minor, id.toString());
            r.setProviderRefundId(result.refundId());
            refunds.saveAndFlush(r);
            if (result.status() != RefundStatus.PROCESSING) {
                ledger.finish(r, result.status() == RefundStatus.COMPLETED, admin);
            }
        }
        return view(id);
    }

    @Override
    @Transactional
    public RefundView reject(AuthUser admin, UUID id, String note) {
        Refund r = lock(id);
        Payment p = payments.findById(r.getPaymentId()).orElseThrow();
        decide(r, admin, note, RefundStatus.REJECTED);
        audit.record(admin, "REFUND_REJECTED", "refund", id, p.getPatientId(), p.getReference() + ": " + note.trim());
        return view(id);
    }

    private Refund lock(UUID id) {
        Refund r = refunds.findForUpdate(id).orElseThrow(() -> ApiException.notFound("The refund"));
        States.require(r.getStatus(), RefundStatus.REQUESTED);
        return r;
    }

    private void decide(Refund r, AuthUser admin, String note, RefundStatus status) {
        r.setStatus(status);
        r.setDecidedBy(admin.id());
        r.setDecidedAt(clock.instant());
        r.setDecisionNote(note.trim());
        refunds.saveAndFlush(r);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<RefundView> search(AuthUser me, RefundStatus status, UUID patientId, int page, int size) {
        SqlFilter filter = new SqlFilter().and("r.status = :status", "status", status).and("p.patient_id = :patient", "patient", patientId);
        if (!me.isAdmin()) {
            filter.and("EXISTS (SELECT 1 FROM patient_assignments a WHERE a.patient_id = p.patient_id AND a.ended_at IS NULL AND a.coordinator_id = :own)").param("own", me.coordinatorId());
        }
        return paged.run(SELECT, FROM, filter, "(r.status = 'REQUESTED') DESC, r.created_at DESC", page, size, RefundServiceImpl::row);
    }

    private RefundView view(UUID id) {
        return jdbc.sql(SELECT + FROM + " WHERE r.id = :id").param("id", id).query(RefundServiceImpl::row).single();
    }

    private static RefundView row(ResultSet rs, int n) throws SQLException {
        return new RefundView(Rows.uuid(rs, "id"), Rows.uuid(rs, "payment_id"), rs.getString("reference"), rs.getString("invoice_number"), Rows.uuid(rs, "patient_id"), rs.getString("full_name"),
                rs.getBigDecimal("amount_inr"), rs.getString("reason"), Rows.enumeration(rs, "status", RefundStatus.class), Rows.uuid(rs, "requested_by"), rs.getString("requester"), rs.getString("decider"), rs.getString("decision_note"),
                Rows.instant(rs, "created_at"), Rows.instant(rs, "completed_at"));
    }
}
