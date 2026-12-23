package com.carevoyage.inquiry.entity;

/** One hospital's view of an inquiry. */
public enum CaseStatus {
    PROPOSED, CONSENTED, FORWARDED, ACCEPTED, DECLINED, CONSULTATION_PROPOSED, CONSULTATION_SCHEDULED, CONSULTED, QUOTED,
    SELECTED, NOT_SELECTED, ADMITTED, DISCHARGED, WITHDRAWN;

    /** The hospital still works on the case, so it may read the shared records. */
    public boolean isActive() {
        return this != DECLINED && this != NOT_SELECTED && this != WITHDRAWN;
    }

    /** Nothing irreversible has happened yet. */
    public boolean canStillEnd() {
        return isActive() && this != ADMITTED && this != DISCHARGED;
    }
}
