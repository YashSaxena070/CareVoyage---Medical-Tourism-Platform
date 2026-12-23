package com.carevoyage.payment.service;

import com.carevoyage.payment.entity.InvoiceType;

import java.util.UUID;

/** An invoice was sent to the patient or withdrawn, so nobody has to check the draft any more. */
public record InvoiceDraftFinished(UUID patientId, InvoiceType type) {
}
