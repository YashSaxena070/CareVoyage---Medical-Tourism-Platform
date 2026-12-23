package com.carevoyage.quotation.entity;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum ChargeCategory {
    CONSULTATION("Consultation", false), HOSPITAL_CHARGES("Hospital charges", false), PROCEDURE("Surgery or procedure", false),
    DOCTOR_FEES("Doctor fees", false), ROOM("Room charges", false), MEDICATION("Medication", true), DIAGNOSTICS("Diagnostics", true),
    ADDITIONAL("Additional services", false);

    private final String label;
    /** What a patient needs is known only during treatment, so these are never fixed prices. */
    private final boolean alwaysEstimate;
}
