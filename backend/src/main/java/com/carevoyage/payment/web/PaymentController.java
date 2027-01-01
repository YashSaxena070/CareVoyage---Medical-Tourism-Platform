package com.carevoyage.payment.web;

import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.payment.dto.PaymentDtos.CheckoutResult;
import com.carevoyage.payment.dto.PaymentDtos.DecisionNote;
import com.carevoyage.payment.dto.PaymentDtos.GatewayCheck;
import com.carevoyage.payment.dto.PaymentDtos.GatewayView;
import com.carevoyage.payment.dto.PaymentDtos.InvoiceRequest;
import com.carevoyage.payment.dto.PaymentDtos.InvoiceView;
import com.carevoyage.payment.dto.PaymentDtos.OfflinePaymentRequest;
import com.carevoyage.payment.dto.PaymentDtos.PayRequest;
import com.carevoyage.payment.dto.PaymentDtos.PaymentOption;
import com.carevoyage.payment.dto.PaymentDtos.PaymentOrder;
import com.carevoyage.payment.dto.PaymentDtos.PaymentStep;
import com.carevoyage.payment.dto.PaymentDtos.PaymentView;
import com.carevoyage.payment.dto.PaymentDtos.RefundRequest;
import com.carevoyage.payment.dto.PaymentDtos.RefundView;
import com.carevoyage.payment.dto.PaymentDtos.SandboxOutcome;
import com.carevoyage.payment.dto.PaymentDtos.WebhookEventView;
import com.carevoyage.payment.entity.InvoiceStatus;
import com.carevoyage.payment.entity.InvoiceType;
import com.carevoyage.payment.entity.PaymentProvider;
import com.carevoyage.payment.entity.PaymentStatus;
import com.carevoyage.payment.entity.RefundStatus;
import com.carevoyage.payment.service.InvoiceService;
import com.carevoyage.payment.service.PaymentService;
import com.carevoyage.payment.service.RefundService;
import com.carevoyage.payment.service.WebhookService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Invoices and payments")
public class PaymentController {
    private final InvoiceService invoices;
    private final PaymentService payments;
    private final RefundService refunds;
    private final WebhookService webhooks;

    @GetMapping({"/patient/invoices", "/agency/invoices"})
    @PreAuthorize("hasAnyAuthority('patient.self', 'invoice.manage')")
    PageResponse<InvoiceView> invoices(@RequestParam(required = false) InvoiceStatus status, @RequestParam(required = false) InvoiceType type, @RequestParam(required = false) UUID patientId,
                                       @RequestParam(defaultValue = "false") boolean overdue, @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size, @Me AuthUser me) {
        return invoices.search(me, status, type, patientId, overdue, page, size);
    }

    @GetMapping("/invoices/{id}")
    @PreAuthorize("hasAnyAuthority('patient.self', 'invoice.manage')")
    InvoiceView invoice(@PathVariable UUID id, @Me AuthUser me) {
        return invoices.detail(me, id);
    }

    @GetMapping(value = "/invoices/{id}/pdf", produces = {MediaType.APPLICATION_PDF_VALUE, MediaType.APPLICATION_PROBLEM_JSON_VALUE})
    @PreAuthorize("hasAnyAuthority('patient.self', 'invoice.manage')")
    ResponseEntity<byte[]> pdf(@PathVariable UUID id, @Me AuthUser me) {
        return invoices.pdf(me, id).asDownload();
    }

    @PostMapping("/patient/invoices/{id}/pay")
    @PreAuthorize("hasAuthority('patient.self')")
    PaymentOrder pay(@PathVariable UUID id, @Valid @RequestBody PayRequest request, @RequestHeader(name = "Idempotency-Key", required = false) String key, @Me AuthUser me) {
        if (key != null && !key.matches("[\\w-]{8,80}")) {
            throw ApiException.badRequest("INVALID_IDEMPOTENCY_KEY", "The Idempotency-Key has 8 to 80 letters, digits or hyphens.");
        }
        return payments.pay(me, id, request, key);
    }

    @GetMapping("/patient/payment-options")
    @PreAuthorize("hasAuthority('patient.self')")
    List<PaymentOption> options() {
        return payments.options();
    }

    @PostMapping("/patient/payments/{id}/refresh")
    @PreAuthorize("hasAuthority('patient.self')")
    PaymentView refresh(@PathVariable UUID id, @Me AuthUser me) {
        return payments.refresh(me, id);
    }

    @PostMapping("/patient/payments/{id}/confirm")
    @PreAuthorize("hasAuthority('patient.self')")
    PaymentView confirm(@PathVariable UUID id, @Valid @RequestBody CheckoutResult result, @Me AuthUser me) {
        return payments.confirmCheckout(me, id, result);
    }

    @PostMapping("/patient/payments/{id}/sandbox")
    @PreAuthorize("hasAuthority('patient.self')")
    PaymentView sandbox(@PathVariable UUID id, @RequestBody SandboxOutcome outcome, @Me AuthUser me) {
        return payments.finishSandbox(me, id, outcome.success());
    }

    @GetMapping({"/patient/payments", "/agency/payments"})
    @PreAuthorize("hasAnyAuthority('patient.self', 'invoice.manage')")
    PageResponse<PaymentView> payments(@RequestParam(required = false) PaymentStatus status, @RequestParam(required = false) UUID patientId, @RequestParam(required = false) UUID invoiceId,
                                       @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size, @Me AuthUser me) {
        return payments.search(me, status, patientId, invoiceId, page, size);
    }

    @GetMapping("/agency/payments/{id}/trail")
    @PreAuthorize("hasAuthority('invoice.manage')")
    List<PaymentStep> trail(@PathVariable UUID id, @Me AuthUser me) {
        return payments.trail(me, id);
    }

    @PostMapping("/agency/invoices")
    @PreAuthorize("hasAuthority('invoice.manage')")
    @ResponseStatus(HttpStatus.CREATED)
    InvoiceView create(@Valid @RequestBody InvoiceRequest request, @Me AuthUser me) {
        return invoices.create(me, request);
    }

    @PutMapping("/agency/invoices/{id}")
    @PreAuthorize("hasAuthority('invoice.manage')")
    InvoiceView update(@PathVariable UUID id, @Valid @RequestBody InvoiceRequest request, @Me AuthUser me) {
        return invoices.update(me, id, request);
    }

    @PostMapping("/agency/invoices/{id}/issue")
    @PreAuthorize("hasAuthority('invoice.manage')")
    InvoiceView issue(@PathVariable UUID id, @Me AuthUser me) {
        return invoices.issue(me, id);
    }

    @PostMapping("/agency/invoices/{id}/void")
    @PreAuthorize("hasAuthority('invoice.manage')")
    InvoiceView cancel(@PathVariable UUID id, @Valid @RequestBody DecisionNote request, @Me AuthUser me) {
        return invoices.cancel(me, id, request.note());
    }

    @PostMapping("/agency/invoices/{id}/record-payment")
    @PreAuthorize("hasAuthority('invoice.manage')")
    @ResponseStatus(HttpStatus.CREATED)
    PaymentView record(@PathVariable UUID id, @Valid @RequestBody OfflinePaymentRequest request, @Me AuthUser me) {
        return payments.recordOffline(me, id, request);
    }

    @GetMapping("/agency/refunds")
    @PreAuthorize("hasAuthority('invoice.manage')")
    PageResponse<RefundView> refunds(@RequestParam(required = false) RefundStatus status, @RequestParam(required = false) UUID patientId, @RequestParam(defaultValue = "0") int page,
                                     @RequestParam(defaultValue = "20") int size, @Me AuthUser me) {
        return refunds.search(me, status, patientId, page, size);
    }

    @PostMapping("/agency/refunds")
    @PreAuthorize("hasAuthority('invoice.manage')")
    @ResponseStatus(HttpStatus.CREATED)
    RefundView requestRefund(@Valid @RequestBody RefundRequest request, @Me AuthUser me) {
        return refunds.request(me, request);
    }

    @PostMapping("/admin/refunds/{id}/approve")
    @PreAuthorize("hasAuthority('refund.approve')")
    RefundView approve(@PathVariable UUID id, @Valid @RequestBody DecisionNote request, @Me AuthUser me) {
        return refunds.approve(me, id, request.note());
    }

    @PostMapping("/admin/refunds/{id}/reject")
    @PreAuthorize("hasAuthority('refund.approve')")
    RefundView reject(@PathVariable UUID id, @Valid @RequestBody DecisionNote request, @Me AuthUser me) {
        return refunds.reject(me, id, request.note());
    }

    @GetMapping("/admin/webhook-events")
    @PreAuthorize("hasAuthority('settings.manage')")
    PageResponse<WebhookEventView> events(@RequestParam(required = false) String status, @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return webhooks.events(status, page, size);
    }

    @GetMapping("/admin/payment-gateways")
    @PreAuthorize("hasAuthority('settings.manage')")
    List<GatewayView> gateways() {
        return webhooks.gateways();
    }

    /** Asks the provider itself, so that a wrong key shows up before the first patient pays. */
    @PostMapping("/admin/payment-gateways/{provider}/check")
    @PreAuthorize("hasAuthority('settings.manage')")
    GatewayCheck check(@PathVariable PaymentProvider provider) {
        return webhooks.check(provider);
    }

    /** Called by the gateway. Authenticated by the signature over the raw body, not by a login. */
    @PostMapping("/webhooks/payments/{provider}")
    Map<String, String> webhook(@PathVariable String provider, @RequestBody byte[] body, @RequestHeader(name = "X-Razorpay-Signature", required = false) String razorpay,
                                @RequestHeader(name = "X-Razorpay-Event-Id", required = false) String eventId, @RequestHeader(name = "Stripe-Signature", required = false) String stripe) {
        return Map.of("result", webhooks.receive(provider, body, "stripe".equalsIgnoreCase(provider) ? stripe : razorpay, eventId));
    }
}
