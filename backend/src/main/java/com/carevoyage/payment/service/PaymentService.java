package com.carevoyage.payment.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.payment.dto.PaymentDtos.CheckoutResult;
import com.carevoyage.payment.dto.PaymentDtos.OfflinePaymentRequest;
import com.carevoyage.payment.dto.PaymentDtos.PayRequest;
import com.carevoyage.payment.dto.PaymentDtos.PaymentOption;
import com.carevoyage.payment.dto.PaymentDtos.PaymentOrder;
import com.carevoyage.payment.dto.PaymentDtos.PaymentStep;
import com.carevoyage.payment.dto.PaymentDtos.PaymentView;
import com.carevoyage.payment.entity.PaymentStatus;
import com.carevoyage.payment.gateway.GatewayEvent;

import org.jspecify.annotations.Nullable;

import java.util.List;
import java.util.UUID;

public interface PaymentService {
    /** The gateways and currencies a patient can choose from. */
    List<PaymentOption> options();

    /** key comes from the website and makes a repeated request harmless. */
    PaymentOrder pay(AuthUser me, UUID invoiceId, PayRequest request, @Nullable String key);

    /** Asks the gateway what became of the payment, for example when the patient returns from its payment page. */
    PaymentView refresh(AuthUser me, UUID paymentId);

    PaymentView confirmCheckout(AuthUser me, UUID paymentId, CheckoutResult result);

    /** Test gateway only: finishes the payment the way a real gateway would, through a signed event. */
    PaymentView finishSandbox(AuthUser me, UUID paymentId, boolean success);

    PaymentView recordOffline(AuthUser me, UUID invoiceId, OfflinePaymentRequest request);

    PageResponse<PaymentView> search(AuthUser me, PaymentStatus status, UUID patientId, UUID invoiceId, int page, int size);

    /** Applies a verified gateway event. Applying the same fact twice changes nothing. */
    String apply(GatewayEvent event);

    int reconcile();

    /** Everything that happened to a payment: steps on the platform, refunds and messages of the gateway. */
    List<PaymentStep> trail(AuthUser me, UUID paymentId);
}
