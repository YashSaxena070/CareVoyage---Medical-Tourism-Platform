package com.carevoyage.payment.service;

import com.carevoyage.common.web.PageResponse;
import com.carevoyage.payment.dto.PaymentDtos.GatewayCheck;
import com.carevoyage.payment.dto.PaymentDtos.GatewayView;
import com.carevoyage.payment.dto.PaymentDtos.WebhookEventView;
import com.carevoyage.payment.entity.PaymentProvider;

import java.util.List;

public interface WebhookService {
    /** Returns what was done. A repeated delivery of the same event is recognised and changes nothing. */
    String receive(String provider, byte[] body, String signature, String eventId);

    List<GatewayView> gateways();

    GatewayCheck check(PaymentProvider provider);

    PageResponse<WebhookEventView> events(String status, int page, int size);
}
