package com.carevoyage.medicaldocument.entity;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum DocumentType {
    PASSPORT(DocumentCategory.IDENTITY), NATIONAL_ID(DocumentCategory.IDENTITY), MEDICAL_HISTORY(DocumentCategory.MEDICAL), MEDICAL_REPORT(DocumentCategory.MEDICAL),
    PRESCRIPTION(DocumentCategory.MEDICAL), LAB_REPORT(DocumentCategory.MEDICAL), IMAGING_REPORT(DocumentCategory.MEDICAL), XRAY(DocumentCategory.MEDICAL),
    TREATMENT_RECORD(DocumentCategory.MEDICAL), DISCHARGE_SUMMARY(DocumentCategory.DISCHARGE), FOLLOW_UP_DOCUMENT(DocumentCategory.MEDICAL),
    VISA_DOCUMENT(DocumentCategory.TRAVEL), TRAVEL_DOCUMENT(DocumentCategory.TRAVEL), HOSPITAL_QUOTATION(DocumentCategory.FINANCIAL), PAYMENT_RECEIPT(DocumentCategory.FINANCIAL),
    OTHER(DocumentCategory.MEDICAL);

    private final DocumentCategory category;
}
