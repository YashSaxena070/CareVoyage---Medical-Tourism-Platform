package com.carevoyage.patient.entity;



public enum JourneyStatus {
    PENDING, IN_PROGRESS, ON_HOLD, COMPLETED, CANCELLED;

    public boolean isClosed() {
        return this == COMPLETED || this == CANCELLED;
    }
}
