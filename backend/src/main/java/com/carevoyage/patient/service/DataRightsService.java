package com.carevoyage.patient.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.patient.dto.PatientDtos.DataRequestDecision;
import com.carevoyage.patient.dto.PatientDtos.DataRequestView;

import java.util.List;
import java.util.Map;
import java.util.UUID;

public interface DataRightsService {
    /** Everything we hold about the patient, without file contents. */
    Map<String, Object> export(AuthUser me);

    DataRequestView requestDeletion(AuthUser me, String note);

    List<DataRequestView> mine(AuthUser me);

    List<DataRequestView> open();

    DataRequestView decide(UUID id, DataRequestDecision decision, AuthUser actor);
}
