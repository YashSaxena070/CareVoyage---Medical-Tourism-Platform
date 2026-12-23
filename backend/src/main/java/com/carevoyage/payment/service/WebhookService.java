package com.carevoyage.payment.service;

import com.carevoyage.common.web.PageResponse;
import com.carevoyage.payment.dto.PaymentDtos.WebhookEventView;

public interface WebhookService {
    /** Returns what was done. A repeated delivery of the same event is recognised and changes nothing. */
    String receive(String provider, byte[] body, String signature, String eventId);

    PageResponse<WebhookEventView> events(String status, int page, int size);
}
