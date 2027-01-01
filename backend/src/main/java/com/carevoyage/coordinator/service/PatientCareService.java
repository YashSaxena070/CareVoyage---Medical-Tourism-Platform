package com.carevoyage.coordinator.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.coordinator.dto.CoordinatorDtos.AgencyPatientDetail;
import com.carevoyage.coordinator.dto.CoordinatorDtos.AgencyPatientRow;
import com.carevoyage.coordinator.dto.CoordinatorDtos.CommunicationEntry;
import com.carevoyage.coordinator.dto.CoordinatorDtos.ContactRequest;
import com.carevoyage.coordinator.dto.CoordinatorDtos.NoteView;
import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.JourneyStatus;
import com.carevoyage.verification.entity.VerificationStatus;

import java.util.List;
import java.util.UUID;

/** Patient records from the agency's side. */
public interface PatientCareService {
    PageResponse<AgencyPatientRow> search(AuthUser me, String q, VerificationStatus verification, JourneyStage stage, JourneyStatus status, String country, boolean unassigned, int page, int size);

    AgencyPatientDetail detail(AuthUser me, UUID patientId);

    /** Everything that was said and sent: messages, emails, calls and contacts that staff noted. */
    List<CommunicationEntry> communications(AuthUser me, UUID patientId);

    List<CommunicationEntry> logContact(AuthUser me, UUID patientId, ContactRequest request);

    PageResponse<AuditService.AuditEntry> activity(AuthUser me, UUID patientId, int page, int size);

    List<NoteView> notes(AuthUser me, UUID patientId);

    NoteView addNote(AuthUser me, UUID patientId, String body);
}
