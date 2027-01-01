package com.carevoyage.payment.dto;

import com.carevoyage.payment.entity.InvoiceStatus;
import com.carevoyage.payment.entity.InvoiceType;
import com.carevoyage.payment.entity.PaymentProvider;
import com.carevoyage.payment.entity.PaymentStatus;
import com.carevoyage.payment.entity.RefundStatus;
import com.carevoyage.pricing.dto.PricingDtos;
import com.carevoyage.pricing.dto.PricingDtos.RateView;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class PaymentDtos {
    private PaymentDtos() {
    }

    public record InvoiceLine(String description, int quantity, BigDecimal unitAmountInr, BigDecimal amountInr) {
    }

    /** total and outstanding are today's conversion for orientation. The invoice is always in INR. */
    public record InvoiceView(UUID id, String number, InvoiceType type, String typeLabel, InvoiceStatus status, UUID patientId, String patientName, String patientNumber, @Nullable UUID hospitalId,
                              @Nullable String hospitalName, @Nullable String quotationReference, BigDecimal subtotalInr, BigDecimal taxInr, BigDecimal totalInr, BigDecimal paidInr, BigDecimal outstandingInr,
                              RateView rate, BigDecimal total, BigDecimal outstanding, LocalDate dueDate, boolean overdue, @Nullable Instant issuedAt, @Nullable String note, boolean payableOnline,
                              List<InvoiceLine> items, Instant createdAt) {
    }

    public record InvoiceItemRequest(@NotBlank @Size(max = 300) String description, @Min(1) @Max(1000) int quantity,
                                     @NotNull @PositiveOrZero @Digits(integer = 10, fraction = 2) BigDecimal unitAmountInr) {
    }

    /** taxPercent is ignored for agency fees, where the platform setting applies. */
    public record InvoiceRequest(@NotNull UUID patientId, @NotNull InvoiceType type, UUID hospitalId, @NotNull LocalDate dueDate, @Size(max = 600) String note,
                                 @DecimalMin("0") @DecimalMax("50") BigDecimal taxPercent, @NotEmpty @Size(max = 40) List<@NotNull @Valid InvoiceItemRequest> items) {
    }

    public record PayRequest(@NotBlank @jakarta.validation.constraints.Pattern(regexp = PricingDtos.CURRENCIES, message = "Choose a supported currency") String currency,
                             PaymentProvider provider) {
    }

    /** The first provider is the recommended one. */
    public record PaymentOption(String currency, List<PaymentProvider> providers) {
    }

    public record PaymentStep(Instant at, String action, String detail, @Nullable String actor) {
    }

    /** What an administrator needs to set a provider up. */
    public record GatewayView(PaymentProvider provider, boolean connected, boolean testMode, boolean active, List<String> currencies, @Nullable String webhookUrl, @Nullable Instant lastEventAt) {
    }

    public record GatewayCheck(boolean working, String message) {
    }

    /** What the browser needs to open the payment window of the gateway, or its payment page if there is a checkoutUrl. */
    public record PaymentOrder(UUID paymentId, String reference, PaymentProvider provider, String orderId, @Nullable String checkoutUrl, @Nullable String publicKey, BigDecimal amountInr, String currency, BigDecimal amount,
                               long amountMinor, RateView rate, String description) {
    }

    public record CheckoutResult(@NotBlank @Size(max = 80) String providerPaymentId, @NotBlank @Size(max = 200) String signature) {
    }

    public record SandboxOutcome(boolean success) {
    }

    public record PaymentView(UUID id, String reference, UUID invoiceId, String invoiceNumber, InvoiceType invoiceType, UUID patientId, String patientName, String caseId, PaymentStatus status, boolean refundPending,
                              BigDecimal amountInr, BigDecimal refundedInr, String currency, @Nullable BigDecimal amount, @Nullable BigDecimal exchangeRate, @Nullable String exchangeRateProvider, PaymentProvider provider,
                              @Nullable String method, @Nullable String failureReason, @Nullable Instant paidAt, Instant createdAt) {
    }

    public record OfflinePaymentRequest(@NotNull @Positive @Digits(integer = 12, fraction = 2) BigDecimal amountInr, @NotBlank @Size(max = 40) String method, @NotNull @PastOrPresent LocalDate receivedOn) {
    }

    public record RefundRequest(@NotNull UUID paymentId, @NotNull @Positive @Digits(integer = 12, fraction = 2) BigDecimal amountInr, @NotBlank @Size(max = 600) String reason) {
    }

    public record DecisionNote(@NotBlank @Size(max = 600) String note) {
    }

    public record RefundView(UUID id, UUID paymentId, String paymentReference, String invoiceNumber, UUID patientId, String patientName, BigDecimal amountInr, String reason, RefundStatus status,
                             UUID requestedById, String requestedByName, @Nullable String decidedByName, @Nullable String decisionNote, Instant createdAt,
                             @Nullable Instant completedAt) {
    }

    public record WebhookEventView(UUID id, String provider, String eventId, String eventType, @Nullable String paymentReference, String status, @Nullable String detail, Instant receivedAt) {
    }
}
