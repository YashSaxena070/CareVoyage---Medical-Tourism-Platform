package com.carevoyage.medicaldocument.entity;



/** The agency checks whether a document is readable, complete and of the right type. This is never a medical opinion. */
public enum DocumentReviewStatus {
    PENDING, APPROVED, REJECTED
}
