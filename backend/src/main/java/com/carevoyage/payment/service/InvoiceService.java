package com.carevoyage.payment.service;

import com.carevoyage.common.pdf.PdfFile;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.payment.dto.PaymentDtos.InvoiceRequest;
import com.carevoyage.payment.dto.PaymentDtos.InvoiceView;
import com.carevoyage.payment.entity.InvoiceStatus;
import com.carevoyage.payment.entity.InvoiceType;

import java.util.UUID;

public interface InvoiceService {
    InvoiceView create(AuthUser me, InvoiceRequest request);

    InvoiceView update(AuthUser me, UUID id, InvoiceRequest request);

    InvoiceView issue(AuthUser me, UUID id);

    InvoiceView cancel(AuthUser me, UUID id, String reason);

    InvoiceView detail(AuthUser user, UUID id);

    PageResponse<InvoiceView> search(AuthUser me, InvoiceStatus status, InvoiceType type, UUID patientId, boolean overdue, int page, int size);

    PdfFile pdf(AuthUser user, UUID id);
}
