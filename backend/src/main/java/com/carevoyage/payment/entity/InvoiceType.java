package com.carevoyage.payment.entity;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum InvoiceType {
    AGENCY_SERVICE("Agency service fee", true), HOSPITAL("Hospital charges", false), TRAVEL("Travel and accommodation", true), CONSULTATION("Consultation", true);

    private final String label;
    /** Hospital charges are paid to the hospital itself and only recorded here, so both flows stay separate. */
    private final boolean payableOnline;
}
