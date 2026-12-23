package com.carevoyage.travel.service;

import java.util.UUID;

/** The coordinator confirmed the travel plan. */
public record JourneyPlanned(UUID patientId) {
}
