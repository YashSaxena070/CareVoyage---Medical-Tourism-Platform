package com.carevoyage.medicaldocument.entity;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum DocumentType {
    PASSPORT(DocumentCategory.IDENTITY), NATIONAL_ID(DocumentCategory.IDENTITY), MEDICAL_REPORT(DocumentCategory.MEDICAL),
    PRESCRIPTION(DocumentCategory.MEDICAL), LAB_REPORT(DocumentCategory.MEDICAL), IMAGING_REPORT(DocumentCategory.MEDICAL),
    TREATMENT_RECORD(DocumentCategory.MEDICAL), DISCHARGE_SUMMARY(DocumentCategory.DISCHARGE), VISA_DOCUMENT(DocumentCategory.TRAVEL),
    OTHER(DocumentCategory.MEDICAL);

    private final DocumentCategory category;
}
