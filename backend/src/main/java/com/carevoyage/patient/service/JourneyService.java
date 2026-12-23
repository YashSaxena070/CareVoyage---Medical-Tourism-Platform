package com.carevoyage.patient.service;

import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.PatientProfile;

import org.jspecify.annotations.Nullable;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface JourneyService {
    record StageView(JourneyStage stage, String state, @Nullable Instant reachedAt, @Nullable String detail) {
    }

    /** Moves the patient forward to this stage. Calls for an earlier or current stage change nothing. */
    void advance(PatientProfile patient, JourneyStage stage, String detail);

    List<StageView> timeline(UUID patientId);
}
