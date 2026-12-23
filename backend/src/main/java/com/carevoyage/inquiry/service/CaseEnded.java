package com.carevoyage.inquiry.service;

import java.util.UUID;

/** One hospital's case is over before treatment. Consultations and quotations that belong to it must stop as well. */
public record CaseEnded(UUID caseId, String reason) {
}
