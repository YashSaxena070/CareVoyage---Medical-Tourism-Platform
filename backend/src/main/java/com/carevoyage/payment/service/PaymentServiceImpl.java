package com.carevoyage.payment.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.Money;
import com.carevoyage.common.util.ReferenceGenerator;
import com.carevoyage.common.util.States;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.coordinator.service.CareTeam;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.patient.service.JourneyService;
import com.carevoyage.payment.dto.PaymentDtos.CheckoutResult;
import com.carevoyage.payment.dto.PaymentDtos.OfflinePaymentRequest;
import com.carevoyage.payment.dto.PaymentDtos.PayRequest;
import com.carevoyage.payment.dto.PaymentDtos.PaymentOption;
import com.carevoyage.payment.dto.PaymentDtos.PaymentOrder;
import com.carevoyage.payment.dto.PaymentDtos.PaymentStep;
import com.carevoyage.payment.dto.PaymentDtos.PaymentView;
import com.carevoyage.payment.entity.Invoice;
import com.carevoyage.payment.entity.InvoiceStatus;
import com.carevoyage.payment.entity.InvoiceType;
import com.carevoyage.payment.entity.Payment;
import com.carevoyage.payment.entity.PaymentProvider;
import com.carevoyage.payment.entity.PaymentStatus;
import com.carevoyage.payment.entity.Refund;
import com.carevoyage.payment.entity.RefundStatus;
import com.carevoyage.payment.gateway.GatewayEvent;
import com.carevoyage.payment.gateway.GatewayEventType;
import com.carevoyage.payment.gateway.PaymentGateway;
import com.carevoyage.payment.gateway.PaymentGateways;
import com.carevoyage.payment.gateway.SandboxGateway;
import com.carevoyage.payment.repository.InvoiceRepository;
import com.carevoyage.payment.repository.PaymentRepository;
import com.carevoyage.payment.repository.RefundRepository;
import com.carevoyage.pricing.dto.PricingDtos;
import com.carevoyage.pricing.dto.PricingDtos.RateView;
import com.carevoyage.pricing.service.ExchangeRateService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Duration;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;

@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentServiceImpl implements PaymentService {
    private static final Duration REUSE_ORDER = Duration.ofMinutes(30);
    private static final Duration GIVE_UP = Duration.ofHours(24);
    private static final Duration WAIT_FOR_WEBHOOK = Duration.ofMinutes(10);
    private static final String SELECT = """
            SELECT p.*, i.invoice_number, i.invoice_type, u.full_name, j.case_id, EXISTS (SELECT 1 FROM refunds r WHERE r.payment_id = p.id AND r.status = 'PROCESSING') AS refund_pending""";
    private static final String FROM = " FROM payments p JOIN invoices i ON i.id = p.invoice_id JOIN patient_profiles pp ON pp.id = p.patient_id JOIN users u ON u.id = pp.user_id"
            + " JOIN patient_journeys j ON j.patient_id = p.patient_id";

    private final PaymentRepository payments;
    private final InvoiceRepository invoices;
    private final RefundRepository refunds;
    private final RefundLedger ledger;
    private final PatientProfileRepository patients;
    private final PaymentGateways gateways;
    private final ObjectProvider<SandboxGateway> sandbox;
    private final ObjectProvider<WebhookService> webhooks;
    private final ExchangeRateService rates;
    private final ReferenceGenerator references;
    private final NotificationService notifications;
    private final CareTeam careTeam;
    private final AccessPolicy policy;
    private final AuditService audit;
    private final JourneyService journey;
    private final PagedQuery paged;
    private final JdbcClient jdbc;
    private final Clock clock;

    @Override
    public List<PaymentOption> options() {
        return Stream.of(PricingDtos.CURRENCIES.split("\\|")).map(c -> new PaymentOption(c, gateways.eligible(c).stream().map(PaymentGateway::provider).toList())).filter(o -> !o.providers().isEmpty()).toList();
    }

    @Override
    @Transactional
    public PaymentOrder pay(AuthUser me, UUID invoiceId, PayRequest r, String key) {
        Invoice i = invoices.findForUpdate(invoiceId).filter(x -> x.getPatientId().equals(me.patientId()) && x.getStatus() != InvoiceStatus.DRAFT).orElseThrow(() -> ApiException.notFound("The invoice"));
        States.require(i.getStatus(), InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID);
        if (!i.getInvoiceType().isPayableOnline()) {
            throw ApiException.conflict("PAID_TO_HOSPITAL", "Hospital charges are paid directly to the hospital. Your coordinator records the payment here.");
        }
        String currency = r.currency();
        // The gateway the patient chose comes first, the other one steps in if it does not answer
        List<PaymentGateway> eligible = gateways.eligible(currency).stream().sorted(Comparator.comparing(g -> g.provider() != r.provider())).toList();
        if (eligible.isEmpty()) {
            throw ApiException.badRequest("CURRENCY_NOT_AVAILABLE", "Online payments in " + currency + " are not possible at the moment. Choose INR, then your bank converts the amount.");
        }
        BigDecimal outstanding = i.getOutstandingInr();
        List<Payment> started = payments.findByInvoiceIdAndStatus(invoiceId, PaymentStatus.CREATED);
        Payment open = key == null ? null : payments.findByPatientIdAndIdempotencyKey(i.getPatientId(), key).orElse(null);
        if (open != null && !(open.getInvoiceId().equals(invoiceId) && open.getChargeCurrency().equals(currency))) {
            throw ApiException.conflict("IDEMPOTENCY_KEY_REUSED", "This request was already used for another payment. Please start again.");
        }
        if (open == null) {
            // A second click continues the same order instead of opening another one
            open = started.stream().filter(p -> p.getProvider() == eligible.getFirst().provider() && p.getChargeCurrency().equals(currency) && p.getAmountInr().compareTo(outstanding) == 0
                    && p.getCreatedAt().isAfter(clock.instant().minus(REUSE_ORDER))).findFirst().orElse(null);
        }
        String description = i.getInvoiceNumber() + ", " + i.getInvoiceType().getLabel();
        RateView rate = open == null ? rates.latest(currency) : new RateView(open.getChargeCurrency(), open.getExchangeRate(), open.getExchangeRateProvider(), open.getExchangeRateAt(), true);
        if (open == null) {
            open = new Payment();
            open.setIdempotencyKey(key);
            open.setReference(references.payment());
            open.setInvoiceId(invoiceId);
            open.setPatientId(i.getPatientId());
            open.setAmountInr(outstanding);
            open.setChargeCurrency(currency);
            open.setChargeAmount(Money.rounded(outstanding.multiply(rate.rate())));
            open.setExchangeRate(rate.rate());
            open.setExchangeRateProvider(rate.provider());
            open.setExchangeRateAt(rate.fetchedAt());
            createOrder(open, eligible, description);
            audit.record(me, "PAYMENT_STARTED", "payment", open.getId(), i.getPatientId(), open.getReference() + " for " + i.getInvoiceNumber() + ", " + Money.of(open.getChargeAmount(), currency) + " with " + open.getProvider());
            // An older payment page must not take the same money a second time
            started.forEach(p -> gateways.find(p.getProvider()).ifPresent(g -> g.close(p.getProviderOrderId())));
        }
        return new PaymentOrder(open.getId(), open.getReference(), open.getProvider(), open.getProviderOrderId(), open.getCheckoutUrl(), gateways.of(open.getProvider()).publicKey(), open.getAmountInr(), currency,
                open.getChargeAmount(), open.getChargeAmountMinor(), rate, description);
    }

    private void createOrder(Payment p, List<PaymentGateway> eligible, String description) {
        p.setProvider(eligible.getFirst().provider());
        payments.save(p);
        ApiException last = null;
        for (PaymentGateway gateway : eligible) {
            try {
                PaymentGateway.GatewayOrder order = gateway.createOrder(p, description);
                p.setProvider(gateway.provider());
                p.setProviderOrderId(order.orderId());
                p.setCheckoutUrl(order.checkoutUrl());
                payments.saveAndFlush(p);
                return;
            } catch (ApiException e) {
                log.warn("{} did not take {}: {}", gateway.provider(), p.getReference(), e.getCode());
                last = e;
            }
        }
        throw Objects.requireNonNull(last);
    }

    @Override
    @Transactional
    public PaymentView refresh(AuthUser me, UUID paymentId) {
        Payment p = own(me, paymentId);
        if (p.getStatus() == PaymentStatus.CREATED || p.getStatus() == PaymentStatus.AUTHORIZED) {
            gateways.of(p.getProvider()).lookUp(p.getProviderOrderId()).forEach(this::apply);
        }
        return view(paymentId);
    }

    @Override
    @Transactional
    public PaymentView confirmCheckout(AuthUser me, UUID paymentId, CheckoutResult result) {
        Payment p = own(me, paymentId);
        PaymentGateway gateway = gateways.of(p.getProvider());
        if (!gateway.verifyCheckout(p.getProviderOrderId(), result.providerPaymentId(), result.signature())) {
            audit.record(me, "PAYMENT_SIGNATURE_WRONG", "payment", paymentId, p.getPatientId(), p.getReference());
            throw ApiException.badRequest("INVALID_SIGNATURE", "The payment could not be verified. If money was taken, it will appear here within a few minutes.");
        }
        gateway.lookUp(p.getProviderOrderId()).forEach(this::apply);
        return view(paymentId);
    }

    @Override
    public PaymentView finishSandbox(AuthUser me, UUID paymentId, boolean success) {
        SandboxGateway test = sandbox.getIfAvailable(() -> {
            throw ApiException.notFound("The test gateway");
        });
        Payment p = own(me, paymentId);
        States.require(p.getStatus(), PaymentStatus.CREATED);
        SandboxGateway.SignedEvent event = test.event(p, success);
        webhooks.getObject().receive("sandbox", event.body(), event.signature(), event.eventId());
        return view(paymentId);
    }

    @Override
    @Transactional
    public PaymentView recordOffline(AuthUser me, UUID invoiceId, OfflinePaymentRequest r) {
        Invoice i = invoices.findForUpdate(invoiceId).filter(x -> policy.canAccessPatient(me, x.getPatientId())).orElseThrow(() -> ApiException.notFound("The invoice"));
        States.require(i.getStatus(), InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID);
        if (r.amountInr().compareTo(i.getOutstandingInr()) > 0) {
            throw ApiException.badRequest("TOO_MUCH", "Only " + Money.inr(i.getOutstandingInr()) + " is outstanding on this invoice.");
        }
        Payment p = new Payment();
        p.setReference(references.payment());
        p.setInvoiceId(invoiceId);
        p.setPatientId(i.getPatientId());
        p.setStatus(PaymentStatus.CAPTURED);
        p.setAmountInr(Money.rounded(r.amountInr()));
        p.setChargeCurrency("INR");
        p.setChargeAmount(Money.rounded(r.amountInr()));
        p.setExchangeRate(BigDecimal.ONE);
        p.setExchangeRateProvider("Base currency");
        p.setExchangeRateAt(clock.instant());
        p.setProvider(PaymentProvider.OFFLINE);
        p.setMethod(r.method().trim());
        p.setPaidAt(r.receivedOn().atStartOfDay(ZoneOffset.UTC).toInstant());
        p.setRecordedBy(me.id());
        payments.saveAndFlush(p);
        addToInvoice(i, p);
        audit.record(me, "PAYMENT_RECORDED", "payment", p.getId(), p.getPatientId(), p.getReference() + " for " + i.getInvoiceNumber() + ", " + Money.inr(p.getAmountInr()) + " by " + p.getMethod());
        return view(p.getId());
    }

    private void addToInvoice(Invoice i, Payment p) {
        i.setPaidInr(i.getPaidInr().add(p.getAmountInr()));
        i.setStatus(i.getOutstandingInr().signum() == 0 ? InvoiceStatus.PAID : InvoiceStatus.PARTIALLY_PAID);
        invoices.saveAndFlush(i);
        PatientProfile patient = patients.findDetailed(p.getPatientId()).orElseThrow();
        if (i.getStatus() == InvoiceStatus.PAID && i.getInvoiceType() == InvoiceType.AGENCY_SERVICE && journey.stageOf(patient.getId()) == JourneyStage.PAYMENT) {
            journey.advance(null, patient, JourneyStage.TRAVEL_PLANNING, "Service fee " + i.getInvoiceNumber() + " paid");
        }
        notifications.notify(patient.getUser(), NotificationType.PAYMENT_RECEIVED, "/patient/invoices", i.getInvoiceNumber());
    }

    @Override
    @Transactional
    public String apply(GatewayEvent e) {
        return switch (e.type()) {
            case PAYMENT_AUTHORIZED, PAYMENT_CAPTURED, PAYMENT_FAILED, PAYMENT_EXPIRED -> applyPayment(e);
            case REFUND_PROCESSED, REFUND_FAILED -> applyRefund(e);
            case OTHER -> "ignored";
        };
    }

    private String applyPayment(GatewayEvent e) {
        UUID id = payments.findByProviderOrderId(String.valueOf(e.orderId())).map(Payment::getId).orElseThrow(() -> ApiException.badRequest("UNKNOWN_ORDER", "No payment belongs to order " + e.orderId()));
        // Same lock order as pay(): invoice first, then payment
        Invoice i = invoices.findForUpdate(payments.findById(id).orElseThrow().getInvoiceId()).orElseThrow();
        Payment p = payments.findForUpdate(id).orElseThrow();
        if (p.getStatus() != PaymentStatus.CREATED && p.getStatus() != PaymentStatus.AUTHORIZED && p.getStatus() != PaymentStatus.FAILED) {
            return "already applied";
        }
        if (e.type() == GatewayEventType.PAYMENT_EXPIRED) {
            // The patient left the payment page. That needs no message
            if (p.getStatus() == PaymentStatus.CREATED) {
                p.setStatus(PaymentStatus.FAILED);
                p.setFailureReason("Not completed");
                payments.saveAndFlush(p);
                audit.record(null, "PAYMENT_NOT_COMPLETED", "payment", id, p.getPatientId(), p.getReference());
            }
            return "not completed";
        }
        if (e.type() == GatewayEventType.PAYMENT_FAILED) {
            if (p.getStatus() == PaymentStatus.FAILED) {
                return "already applied";
            }
            p.setStatus(PaymentStatus.FAILED);
            p.setFailureReason(e.failureReason() == null ? "The payment was declined" : shorten(e.failureReason()));
            payments.saveAndFlush(p);
            audit.record(null, "PAYMENT_FAILED", "payment", id, p.getPatientId(), p.getReference() + ": " + p.getFailureReason());
            notifications.notify(patients.findDetailed(p.getPatientId()).orElseThrow().getUser(), NotificationType.PAYMENT_FAILED, "/patient/invoices", i.getInvoiceNumber());
            return "failed";
        }
        if (e.amountMinor() != p.getChargeAmountMinor() || !p.getChargeCurrency().equals(e.currency())) {
            throw ApiException.badRequest("AMOUNT_MISMATCH", p.getReference() + " expected " + p.getChargeAmountMinor() + " " + p.getChargeCurrency() + ", the gateway reported " + e.amountMinor() + " " + e.currency());
        }
        p.setProviderPaymentId(e.paymentId());
        p.setMethod(e.method());
        p.setFailureReason(null);
        if (e.type() == GatewayEventType.PAYMENT_AUTHORIZED) {
            p.setStatus(PaymentStatus.AUTHORIZED);
            payments.saveAndFlush(p);
            audit.record(null, "PAYMENT_AUTHORIZED", "payment", id, p.getPatientId(), p.getReference());
            return "authorized";
        }
        if (p.getAmountInr().compareTo(i.getOutstandingInr()) > 0 || i.getStatus() == InvoiceStatus.VOID) {
            // Money arrived for something already settled. Nobody may lose it silently.
            p.setStatus(PaymentStatus.CAPTURED);
            p.setPaidAt(clock.instant());
            payments.saveAndFlush(p);
            audit.record(null, "PAYMENT_NEEDS_REFUND", "payment", id, p.getPatientId(), p.getReference() + " was captured but " + i.getInvoiceNumber() + " is already settled");
            notifications.notifyAll(careTeam.responsibleFor(p.getPatientId()), NotificationType.STAFF_APPROVAL_WAITING, "/coordinator/invoices", p.getReference(), "This payment arrived twice. Please request a refund.");
            return "captured, invoice already settled";
        }
        p.setStatus(PaymentStatus.CAPTURED);
        p.setPaidAt(clock.instant());
        payments.saveAndFlush(p);
        addToInvoice(i, p);
        audit.record(null, "PAYMENT_CAPTURED", "payment", id, p.getPatientId(), p.getReference() + " for " + i.getInvoiceNumber() + ", " + Money.of(p.getChargeAmount(), p.getChargeCurrency()));
        return "captured";
    }

    private String applyRefund(GatewayEvent e) {
        Refund r = refunds.findByProviderRefundId(String.valueOf(e.refundId())).flatMap(x -> refunds.findForUpdate(x.getId()))
                .orElseThrow(() -> ApiException.badRequest("UNKNOWN_REFUND", "No refund belongs to " + e.refundId()));
        if (r.getStatus() != RefundStatus.PROCESSING) {
            return "already applied";
        }
        ledger.finish(r, e.type() == GatewayEventType.REFUND_PROCESSED, null);
        return "refund " + States.label(r.getStatus());
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<PaymentView> search(AuthUser me, PaymentStatus status, UUID patientId, UUID invoiceId, int page, int size) {
        SqlFilter filter = new SqlFilter().and("p.status = :status", "status", status).and("p.patient_id = :patient", "patient", patientId).and("p.invoice_id = :invoice", "invoice", invoiceId);
        switch (me.role()) {
            case PATIENT -> filter.and("p.patient_id = :own").param("own", me.patientId());
            case AGENCY_COORDINATOR -> filter.and("EXISTS (SELECT 1 FROM patient_assignments a WHERE a.patient_id = p.patient_id AND a.ended_at IS NULL AND a.coordinator_id = :own)").param("own", me.coordinatorId());
            case SUPER_ADMIN -> {
            }
            default -> filter.and("false");
        }
        return paged.run(SELECT, FROM, filter, "COALESCE(p.paid_at, p.created_at) DESC", page, size, PaymentServiceImpl::row);
    }

    /** Asks the gateway about unfinished payments, in case a webhook got lost. */
    @Override
    public int reconcile() {
        return gateways.connected().stream().mapToInt(g -> reconcilePayments(g) + reconcileRefunds(g)).sum();
    }

    private int reconcileRefunds(PaymentGateway gateway) {
        int changed = 0;
        for (Refund r : refunds.findUnfinished(gateway.provider(), clock.instant().minus(WAIT_FOR_WEBHOOK), PageRequest.of(0, 100))) {
            try {
                RefundStatus status = gateway.lookUpRefund(r.getProviderRefundId()).status();
                if (status != RefundStatus.PROCESSING) {
                    ledger.finish(r, status == RefundStatus.COMPLETED, null);
                    changed++;
                }
            } catch (RuntimeException e) {
                log.error("Reconciliation of refund {} failed: {}", r.getId(), e.getMessage());
            }
        }
        return changed;
    }

    private int reconcilePayments(PaymentGateway gateway) {
        List<Payment> open = payments.findByProviderAndStatusInAndCreatedAtBefore(gateway.provider(), List.of(PaymentStatus.CREATED, PaymentStatus.AUTHORIZED), clock.instant().minus(WAIT_FOR_WEBHOOK), PageRequest.of(0, 100));
        int changed = 0;
        for (Payment p : open) {
            try {
                List<GatewayEvent> facts = gateway.lookUp(p.getProviderOrderId());
                GatewayEvent result = facts.stream().filter(f -> f.type() == GatewayEventType.PAYMENT_CAPTURED || f.type() == GatewayEventType.PAYMENT_EXPIRED).findFirst().orElse(null);
                if (result != null) {
                    apply(result);
                    changed++;
                } else if (p.getStatus() == PaymentStatus.CREATED && p.getCreatedAt().isBefore(clock.instant().minus(GIVE_UP))) {
                    jdbc.sql("UPDATE payments SET status = 'FAILED', failure_reason = 'Not completed', updated_at = now() WHERE id = :id AND status = 'CREATED'").param("id", p.getId()).update();
                    changed++;
                }
            } catch (RuntimeException e) {
                log.error("Reconciliation of {} failed: {}", p.getReference(), e.getMessage());
            }
        }
        return changed;
    }

    @Override
    @Transactional(readOnly = true)
    public List<PaymentStep> trail(AuthUser me, UUID paymentId) {
        Payment p = payments.findById(paymentId).filter(x -> policy.canAccessPatient(me, x.getPatientId())).orElseThrow(() -> ApiException.notFound("The payment"));
        return jdbc.sql("""
                SELECT a.created_at, a.action, a.summary, u.full_name FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id
                WHERE (a.entity_type = 'payment' AND a.entity_id = :id) OR (a.entity_type = 'refund' AND a.entity_id IN (SELECT id FROM refunds WHERE payment_id = :id))
                UNION ALL
                SELECT e.created_at, e.event_type, 'Message of ' || initcap(e.provider) || ': ' || COALESCE(e.detail, lower(e.status)), NULL FROM payment_webhook_events e WHERE e.payment_id = :id
                ORDER BY 1""").param("id", p.getId()).query((rs, n) -> new PaymentStep(Rows.instant(rs, "created_at"), rs.getString("action"), rs.getString("summary"), rs.getString("full_name"))).list();
    }

    private Payment own(AuthUser me, UUID id) {
        return payments.findById(id).filter(p -> p.getPatientId().equals(me.patientId())).orElseThrow(() -> ApiException.notFound("The payment"));
    }

    private static String shorten(String text) {
        return text.length() > 400 ? text.substring(0, 400) : text;
    }

    private PaymentView view(UUID id) {
        return jdbc.sql(SELECT + FROM + " WHERE p.id = :id").param("id", id).query(PaymentServiceImpl::row).single();
    }

    private static PaymentView row(ResultSet rs, int n) throws SQLException {
        return new PaymentView(Rows.uuid(rs, "id"), rs.getString("reference"), Rows.uuid(rs, "invoice_id"), rs.getString("invoice_number"), Rows.enumeration(rs, "invoice_type", InvoiceType.class),
                Rows.uuid(rs, "patient_id"), rs.getString("full_name"), rs.getString("case_id"), Rows.enumeration(rs, "status", PaymentStatus.class), rs.getBoolean("refund_pending"), rs.getBigDecimal("amount_inr"), rs.getBigDecimal("refunded_inr"),
                rs.getString("charge_currency"), rs.getBigDecimal("charge_amount"), rs.getBigDecimal("exchange_rate").stripTrailingZeros(), rs.getString("exchange_rate_provider"),
                Rows.enumeration(rs, "provider", PaymentProvider.class), rs.getString("method"), rs.getString("failure_reason"), Rows.instant(rs, "paid_at"), Rows.instant(rs, "created_at"));
    }
}
