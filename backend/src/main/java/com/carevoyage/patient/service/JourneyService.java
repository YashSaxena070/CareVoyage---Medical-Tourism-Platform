package com.carevoyage.patient.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.patient.dto.JourneyDtos.JourneyDetail;
import com.carevoyage.patient.dto.JourneyDtos.JourneyUpdate;
import com.carevoyage.patient.dto.JourneyDtos.JourneyView;
import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.PatientProfile;

import org.jspecify.annotations.Nullable;

import java.time.LocalDate;
import java.util.UUID;

public interface JourneyService {
    /**
     * SQL condition for a journey (alias j) that stays in its stage for longer than planned. The setting is found first and read as a number after that,
     * because a database checks the parts of a WHERE clause in any order, and most settings are words.
     */
    String LATE = """
            (j.journey_status = 'IN_PROGRESS' AND COALESCE(j.stage_since < now()
             - NULLIF((SELECT s.value FROM system_settings s WHERE s.setting_key = 'journey.days.' || lower(j.current_stage))::numeric, 0) * interval '1 day', false))""";

    void start(PatientProfile patient);

    /** Something happened that moves the patient forward to this stage. Calls for an earlier or the current stage change nothing. */
    void advance(@Nullable AuthUser actor, PatientProfile patient, JourneyStage stage, String reason);

    /** A new inquiry leads to the document review. It also opens a journey again that was completed or cancelled. */
    void inquiryReceived(AuthUser actor, PatientProfile patient, String reason);

    /** A change by the agency. Clinical stages stay with doctors and hospitals. */
    JourneyDetail update(AuthUser me, UUID patientId, JourneyUpdate request);

    void assignCoordinator(UUID patientId, UUID coordinatorId);

    void planTravel(UUID patientId, @Nullable LocalDate arrival, @Nullable LocalDate departure);

    JourneyStage stageOf(UUID patientId);

    JourneyView view(UUID patientId);

    JourneyDetail detail(AuthUser me, UUID patientId);
}
