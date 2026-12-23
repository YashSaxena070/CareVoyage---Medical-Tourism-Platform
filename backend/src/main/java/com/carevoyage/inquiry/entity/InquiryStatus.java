package com.carevoyage.inquiry.entity;

public enum InquiryStatus {
    SUBMITTED, DOCUMENTS_REQUIRED, AWAITING_CONSENT, READY_TO_FORWARD, WITH_HOSPITAL, CONSULTATION, QUOTED, ACCEPTED,
    IN_TREATMENT, COMPLETED, CLOSED, CANCELLED;

    public boolean isFinished() {
        return this == COMPLETED || this == CLOSED || this == CANCELLED;
    }
}
