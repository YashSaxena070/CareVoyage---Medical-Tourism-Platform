package com.carevoyage.coordinator.web;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.coordinator.dto.CoordinatorDtos.AgencyPatientDetail;
import com.carevoyage.coordinator.dto.CoordinatorDtos.AgencyPatientRow;
import com.carevoyage.coordinator.dto.CoordinatorDtos.AssignRequest;
import com.carevoyage.coordinator.dto.CoordinatorDtos.AvailabilityRequest;
import com.carevoyage.coordinator.dto.CoordinatorDtos.AvailabilityView;
import com.carevoyage.coordinator.dto.CoordinatorDtos.CommunicationEntry;
import com.carevoyage.coordinator.dto.CoordinatorDtos.ContactRequest;
import com.carevoyage.coordinator.dto.CoordinatorDtos.ConversationView;
import com.carevoyage.coordinator.dto.CoordinatorDtos.CoordinatorCard;
import com.carevoyage.coordinator.dto.CoordinatorDtos.CoordinatorUpdate;
import com.carevoyage.coordinator.dto.CoordinatorDtos.CoordinatorView;
import com.carevoyage.coordinator.dto.CoordinatorDtos.EscalationRequest;
import com.carevoyage.coordinator.dto.CoordinatorDtos.MessageRequest;
import com.carevoyage.coordinator.dto.CoordinatorDtos.MessageView;
import com.carevoyage.coordinator.dto.CoordinatorDtos.NoteRequest;
import com.carevoyage.coordinator.dto.CoordinatorDtos.NoteView;
import com.carevoyage.coordinator.dto.CoordinatorDtos.TaskRequest;
import com.carevoyage.coordinator.dto.CoordinatorDtos.TaskStatusRequest;
import com.carevoyage.coordinator.dto.CoordinatorDtos.TaskView;
import com.carevoyage.coordinator.dto.CoordinatorDtos.TeamMember;
import com.carevoyage.coordinator.entity.TaskStatus;
import com.carevoyage.coordinator.service.AssignmentService;
import com.carevoyage.coordinator.service.MessageService;
import com.carevoyage.coordinator.service.PatientCareService;
import com.carevoyage.coordinator.service.TaskService;
import com.carevoyage.patient.dto.JourneyDtos.JourneyDetail;
import com.carevoyage.patient.dto.JourneyDtos.JourneyUpdate;
import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.JourneyStatus;
import com.carevoyage.patient.service.JourneyService;
import com.carevoyage.verification.entity.VerificationStatus;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Agency CRM")
public class CoordinatorController {
    private final PatientCareService patients;
    private final AssignmentService assignments;
    private final TaskService tasks;
    private final MessageService messages;
    private final JourneyService journeys;

    @GetMapping("/agency/patients")
    @PreAuthorize("hasAuthority('patient.read')")
    PageResponse<AgencyPatientRow> patients(@RequestParam(required = false) String q, @RequestParam(required = false) VerificationStatus verification,
                                            @RequestParam(required = false) JourneyStage stage, @RequestParam(required = false) JourneyStatus status,
                                            @RequestParam(required = false) String country,
                                            @RequestParam(defaultValue = "false") boolean unassigned, @RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "20") int size, @Me AuthUser me) {
        return patients.search(me, q, verification, stage, status, country, unassigned, page, size);
    }

    @GetMapping("/agency/patients/{id}")
    @PreAuthorize("hasAuthority('patient.read')")
    AgencyPatientDetail patient(@PathVariable UUID id, @Me AuthUser me) {
        return patients.detail(me, id);
    }

    @GetMapping("/agency/patients/{id}/journey")
    @PreAuthorize("hasAuthority('patient.read')")
    JourneyDetail journey(@PathVariable UUID id, @Me AuthUser me) {
        return journeys.detail(me, id);
    }

    /** The agency moves administrative steps only. Doctors and hospitals move the clinical ones with their work on the case. */
    @PutMapping("/agency/patients/{id}/journey")
    @PreAuthorize("hasAuthority('task.manage')")
    JourneyDetail updateJourney(@PathVariable UUID id, @Valid @RequestBody JourneyUpdate request, @Me AuthUser me) {
        return journeys.update(me, id, request);
    }

    @GetMapping("/agency/patients/{id}/communications")
    @PreAuthorize("hasAuthority('patient.read')")
    List<CommunicationEntry> communications(@PathVariable UUID id, @Me AuthUser me) {
        return patients.communications(me, id);
    }

    @PostMapping("/agency/patients/{id}/communications")
    @PreAuthorize("hasAuthority('task.manage')")
    @ResponseStatus(HttpStatus.CREATED)
    List<CommunicationEntry> logContact(@PathVariable UUID id, @Valid @RequestBody ContactRequest request, @Me AuthUser me) {
        return patients.logContact(me, id, request);
    }

    @GetMapping("/agency/patients/{id}/activity")
    @PreAuthorize("hasAuthority('patient.read')")
    PageResponse<AuditService.AuditEntry> activity(@PathVariable UUID id, @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size, @Me AuthUser me) {
        return patients.activity(me, id, page, size);
    }

    @GetMapping("/agency/patients/{id}/notes")
    @PreAuthorize("hasAuthority('task.manage')")
    List<NoteView> notes(@PathVariable UUID id, @Me AuthUser me) {
        return patients.notes(me, id);
    }

    @PostMapping("/agency/patients/{id}/notes")
    @PreAuthorize("hasAuthority('task.manage')")
    @ResponseStatus(HttpStatus.CREATED)
    NoteView addNote(@PathVariable UUID id, @Valid @RequestBody NoteRequest request, @Me AuthUser me) {
        return patients.addNote(me, id, request.body());
    }

    @GetMapping("/agency/patients/{id}/messages")
    @PreAuthorize("hasAuthority('message.agency')")
    List<MessageView> messages(@PathVariable UUID id, @Me AuthUser me) {
        return messages.read(me, id);
    }

    @PostMapping("/agency/patients/{id}/messages")
    @PreAuthorize("hasAuthority('message.agency')")
    @ResponseStatus(HttpStatus.CREATED)
    MessageView send(@PathVariable UUID id, @Valid @RequestBody MessageRequest request, @Me AuthUser me) {
        return messages.send(me, id, request.body());
    }

    @GetMapping("/agency/conversations")
    @PreAuthorize("hasAuthority('message.agency')")
    List<ConversationView> conversations(@Me AuthUser me) {
        return messages.conversations(me);
    }

    @GetMapping("/patient/messages")
    @PreAuthorize("hasAuthority('patient.self')")
    List<MessageView> ownMessages(@Me AuthUser me) {
        return messages.read(me, me.patientId());
    }

    @PostMapping("/patient/messages")
    @PreAuthorize("hasAuthority('patient.self')")
    @ResponseStatus(HttpStatus.CREATED)
    MessageView write(@Valid @RequestBody MessageRequest request, @Me AuthUser me) {
        return messages.send(me, me.patientId(), request.body());
    }

    @GetMapping("/patient/coordinator")
    @PreAuthorize("hasAuthority('patient.self')")
    CoordinatorCard coordinator(@Me AuthUser me) {
        return assignments.cardFor(me.patientId());
    }

    @GetMapping("/agency/tasks")
    @PreAuthorize("hasAuthority('task.manage')")
    PageResponse<TaskView> tasks(@RequestParam(required = false) TaskStatus status, @RequestParam(defaultValue = "false") boolean open, @RequestParam(defaultValue = "false") boolean overdue,
                                 @RequestParam(required = false) UUID patientId, @RequestParam(required = false) UUID assigneeId, @RequestParam(defaultValue = "0") int page,
                                 @RequestParam(defaultValue = "20") int size, @Me AuthUser me) {
        return tasks.search(me, status, open, overdue, patientId, assigneeId, page, size);
    }

    @PostMapping("/agency/tasks")
    @PreAuthorize("hasAuthority('task.manage')")
    @ResponseStatus(HttpStatus.CREATED)
    TaskView createTask(@Valid @RequestBody TaskRequest request, @Me AuthUser me) {
        return tasks.create(me, request);
    }

    @PutMapping("/agency/tasks/{id}")
    @PreAuthorize("hasAuthority('task.manage')")
    TaskView updateTask(@PathVariable UUID id, @Valid @RequestBody TaskRequest request, @Me AuthUser me) {
        return tasks.update(me, id, request);
    }

    @PutMapping("/agency/tasks/{id}/status")
    @PreAuthorize("hasAuthority('task.manage')")
    TaskView taskStatus(@PathVariable UUID id, @Valid @RequestBody TaskStatusRequest request, @Me AuthUser me) {
        return tasks.changeStatus(me, id, request.status());
    }

    @PostMapping("/agency/tasks/{id}/escalate")
    @PreAuthorize("hasAuthority('task.manage')")
    TaskView escalateTask(@PathVariable UUID id, @Valid @RequestBody EscalationRequest request, @Me AuthUser me) {
        return tasks.escalate(me, id, request.reason());
    }

    @GetMapping("/agency/team")
    @PreAuthorize("hasAuthority('task.manage')")
    List<TeamMember> team() {
        return tasks.team();
    }

    @GetMapping("/agency/availability")
    @PreAuthorize("hasRole('AGENCY_COORDINATOR')")
    AvailabilityView currentAvailability(@Me AuthUser me) {
        return new AvailabilityView(assignments.isAvailable(me));
    }

    @PutMapping("/agency/availability")
    @PreAuthorize("hasRole('AGENCY_COORDINATOR')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void availability(@Valid @RequestBody AvailabilityRequest request, @Me AuthUser me) {
        assignments.setAvailability(me, request.available());
    }

    @GetMapping("/admin/coordinators")
    @PreAuthorize("hasAuthority('patient.assign')")
    List<CoordinatorView> coordinators() {
        return assignments.coordinators();
    }

    @PutMapping("/admin/coordinators/{id}")
    @PreAuthorize("hasAuthority('patient.assign')")
    CoordinatorView updateCoordinator(@PathVariable UUID id, @Valid @RequestBody CoordinatorUpdate request, @Me AuthUser me) {
        return assignments.update(me, id, request);
    }

    @PostMapping("/admin/patients/{id}/assign")
    @PreAuthorize("hasAuthority('patient.assign')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void assign(@PathVariable UUID id, @Valid @RequestBody AssignRequest request, @Me AuthUser me) {
        assignments.assign(me, id, request.coordinatorId(), request.reason());
    }
}
