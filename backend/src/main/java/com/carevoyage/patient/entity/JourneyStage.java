package com.carevoyage.patient.entity;

/** Order matters: a patient only moves forward. */
public enum JourneyStage {
    REGISTRATION, VERIFICATION, MEDICAL_REVIEW, CONSULTATION, QUOTATION, CONFIRMATION, TRAVEL_PLANNING, ARRIVAL,
    TREATMENT, DISCHARGE, FOLLOW_UP
}
