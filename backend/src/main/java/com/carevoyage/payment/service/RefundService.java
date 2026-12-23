package com.carevoyage.payment.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.payment.dto.PaymentDtos.RefundRequest;
import com.carevoyage.payment.dto.PaymentDtos.RefundView;
import com.carevoyage.payment.entity.RefundStatus;

import java.util.UUID;

public interface RefundService {
    RefundView request(AuthUser me, RefundRequest request);

    RefundView approve(AuthUser admin, UUID id, String note);

    RefundView reject(AuthUser admin, UUID id, String note);

    PageResponse<RefundView> search(AuthUser me, RefundStatus status, UUID patientId, int page, int size);
}
