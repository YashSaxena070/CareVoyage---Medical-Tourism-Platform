package com.carevoyage.patient.entity;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/** What is going on in a patient's case now, in the order of a usual journey. Clinical stages follow the work of doctors and hospitals and cannot be set by the agency. */
@Getter
@RequiredArgsConstructor
public enum JourneyStage {
    REGISTRATION(false), IDENTITY_VERIFICATION(false), MEDICAL_DOCUMENT_COLLECTION(false), DOCUMENT_REVIEW(false), HOSPITAL_REFERRAL(false), DOCTOR_CONSULTATION(true),
    TREATMENT_QUOTATION(false), QUOTATION_APPROVAL(false), PAYMENT(false), TRAVEL_PLANNING(false), ARRIVAL(false), HOSPITAL_ADMISSION(true), TREATMENT(true), DISCHARGE(true),
    POST_TREATMENT_FOLLOWUP(false), COMPLETED(false);

    private final boolean clinical;

    public boolean isAfter(JourneyStage other) {
        return ordinal() > other.ordinal();
    }
}
