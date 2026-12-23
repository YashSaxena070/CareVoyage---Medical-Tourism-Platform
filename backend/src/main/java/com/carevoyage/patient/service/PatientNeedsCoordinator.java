package com.carevoyage.patient.service;

import java.util.UUID;

/** Published when a patient reaches a point where the agency has to act. */
public record PatientNeedsCoordinator(UUID patientId, String reason) {
}
