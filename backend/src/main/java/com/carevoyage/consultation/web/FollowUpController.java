package com.carevoyage.consultation.web;

import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.consultation.dto.ConsultationDtos.FollowUpAnswer;
import com.carevoyage.consultation.dto.ConsultationDtos.FollowUpRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.FollowUpView;
import com.carevoyage.consultation.entity.FollowUpStatus;
import com.carevoyage.consultation.service.FollowUpService;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Follow-ups")
public class FollowUpController {
    private final FollowUpService service;
    private final AccessPolicy policy;

    @GetMapping("/patient/follow-ups")
    @PreAuthorize("hasAuthority('patient.self')")
    List<FollowUpView> mine(@Me AuthUser me) {
        return service.ofPatient(me.patientId());
    }

    @GetMapping("/agency/patients/{patientId}/follow-ups")
    @PreAuthorize("hasAuthority('followup.manage')")
    List<FollowUpView> ofPatient(@PathVariable UUID patientId, @Me AuthUser me) {
        policy.requirePatientAccess(me, patientId);
        return service.ofPatient(patientId);
    }

    @PostMapping("/patient/follow-ups/{id}/respond")
    @PreAuthorize("hasAuthority('patient.self')")
    FollowUpView respond(@PathVariable UUID id, @Valid @RequestBody FollowUpAnswer answer, @Me AuthUser me) {
        return service.respond(me, id, answer);
    }

    @GetMapping({"/doctor/follow-ups", "/agency/follow-ups"})
    @PreAuthorize("hasAuthority('followup.manage')")
    PageResponse<FollowUpView> search(@RequestParam(required = false) FollowUpStatus status, @RequestParam(required = false) Boolean needsAttention,
                                      @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size, @Me AuthUser me) {
        return service.search(me, status, needsAttention, page, size);
    }

    @PostMapping("/doctor/cases/{caseId}/follow-ups")
    @PreAuthorize("hasAuthority('followup.manage')")
    @ResponseStatus(HttpStatus.CREATED)
    FollowUpView createForCase(@PathVariable UUID caseId, @Valid @RequestBody FollowUpRequest request, @Me AuthUser me) {
        return service.createForCase(me, caseId, request);
    }

    @PostMapping("/agency/patients/{patientId}/follow-ups")
    @PreAuthorize("hasAuthority('followup.manage')")
    @ResponseStatus(HttpStatus.CREATED)
    FollowUpView createForPatient(@PathVariable UUID patientId, @Valid @RequestBody FollowUpRequest request, @Me AuthUser me) {
        return service.createForPatient(me, patientId, request);
    }

    @PostMapping({"/doctor/follow-ups/{id}/complete", "/agency/follow-ups/{id}/complete"})
    @PreAuthorize("hasAuthority('followup.manage')")
    FollowUpView complete(@PathVariable UUID id, @Me AuthUser me) {
        return service.complete(me, id);
    }
}
