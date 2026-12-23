package com.carevoyage.payment.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.payment.dto.PaymentDtos.CheckoutResult;
import com.carevoyage.payment.dto.PaymentDtos.OfflinePaymentRequest;
import com.carevoyage.payment.dto.PaymentDtos.PaymentOrder;
import com.carevoyage.payment.dto.PaymentDtos.PaymentView;
import com.carevoyage.payment.entity.PaymentStatus;
import com.carevoyage.payment.gateway.GatewayEvent;

import java.util.UUID;

public interface PaymentService {
    PaymentOrder pay(AuthUser me, UUID invoiceId, String currency);

    PaymentView confirmCheckout(AuthUser me, UUID paymentId, CheckoutResult result);

    /** Test gateway only: finishes the payment the way a real gateway would, through a signed event. */
    PaymentView finishSandbox(AuthUser me, UUID paymentId, boolean success);

    PaymentView recordOffline(AuthUser me, UUID invoiceId, OfflinePaymentRequest request);

    PageResponse<PaymentView> search(AuthUser me, PaymentStatus status, UUID patientId, UUID invoiceId, int page, int size);

    /** Applies a verified gateway event. Applying the same fact twice changes nothing. */
    String apply(GatewayEvent event);

    int reconcile();
}
