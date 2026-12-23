package com.carevoyage.quotation.service;

import com.carevoyage.common.pdf.PdfBuilder;
import com.carevoyage.common.util.Money;
import com.carevoyage.quotation.dto.QuotationDtos.QuotationView;

import org.springframework.stereotype.Component;

import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Component
public class QuotationPdf {
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ENGLISH).withZone(ZoneOffset.UTC);

    public byte[] render(QuotationView q) {
        PdfBuilder pdf = new PdfBuilder("Treatment quotation", q.reference(),
                "Issued by the hospital through CareVoyage, a medical facilitation agency. CareVoyage does not provide medical care. This document contains personal health information.");
        pdf.notice(switch (q.status()) {
            case DRAFT -> "DRAFT. Not sent to the patient.";
            case WITHDRAWN -> "WITHDRAWN. This quotation is no longer valid.";
            case EXPIRED -> "EXPIRED. This quotation is no longer valid.";
            case DECLINED -> "DECLINED by the patient.";
            case SENT, ACCEPTED -> q.provisional()
                    ? "PROVISIONAL. The prices become final only after the hospital and the treating doctor have confirmed them."
                    : "CONFIRMED by the hospital on " + DATE.format(q.hospitalConfirmedAt()) + " and by the treating doctor on " + DATE.format(q.doctorConfirmedAt()) + ".";
        });
        Map<String, String> facts = new LinkedHashMap<>();
        facts.put("Patient", PdfBuilder.printable(q.patientName()) ? q.patientName() : "Patient " + q.patientNumber());
        facts.put("Hospital", q.hospitalName() + ", " + q.hospitalCity());
        facts.put("Patient number", q.patientNumber() == null ? "-" : q.patientNumber());
        facts.put("Doctor", q.doctorName() == null ? "To be named" : q.doctorName());
        facts.put("Treatment", q.treatmentName());
        facts.put("Inquiry", q.inquiryReference());
        facts.put("Hospital stay", "about " + q.estimatedStayDays() + " days");
        facts.put("Recovery", "about " + q.estimatedRecoveryDays() + " days");
        facts.put("Issued", q.sentAt() == null ? "-" : DATE.format(q.sentAt()));
        facts.put("Valid until", DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ENGLISH).format(q.validUntil()));
        pdf.facts(facts).heading(q.title());
        List<List<String>> rows = q.items().stream().map(i -> List.of(i.categoryLabel(), i.description() + (i.estimate() ? " (estimate)" : ""), String.valueOf(i.quantity()),
                Money.inr(i.unitAmountInr()), Money.inr(i.amountInr()))).toList();
        pdf.table(new float[]{2.1f, 4, 0.8f, 2, 2}, List.of("Category", "Description", "Qty", "Unit price", "Amount"), rows, 2);
        pdf.total("Total in Indian rupees", Money.inr(q.totalInr()), true);
        if (q.rate() != null && !"INR".equals(q.rate().currency())) {
            pdf.total("Approximate value", Money.of(q.total(), q.rate().currency()), false);
            pdf.paragraph("The hospital charges in INR. The converted amount is for orientation: 1 INR = " + q.rate().rate().stripTrailingZeros().toPlainString() + " " + q.rate().currency()
                    + ", " + q.rate().provider() + ", " + DATE.format(q.rate().takenAt()) + ".");
        }
        if (!q.exclusions().isEmpty()) {
            pdf.heading("Not included").bullets(q.exclusions());
        }
        pdf.paragraph("The CareVoyage service fee, flights, visa and accommodation are never part of a hospital quotation. They are shown and invoiced separately.");
        pdf.heading("Terms").paragraph(q.terms());
        return pdf.build();
    }
}
