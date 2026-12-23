package com.carevoyage.quotation.service;

import java.math.BigDecimal;
import java.util.UUID;

/** Published when a patient chose a hospital. Billing and travel planning start from here. */
public record QuotationAccepted(UUID quotationId, String reference, UUID patientId, UUID hospitalId, BigDecimal totalInr) {
}
