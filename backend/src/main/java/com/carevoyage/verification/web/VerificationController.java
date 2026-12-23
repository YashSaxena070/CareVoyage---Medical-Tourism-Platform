package com.carevoyage.verification.web;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.verification.dto.VerificationDtos.PatientVerification;
import com.carevoyage.verification.dto.VerificationDtos.RejectRequest;
import com.carevoyage.verification.dto.VerificationDtos.ResubmissionRequest;
import com.carevoyage.verification.dto.VerificationDtos.VerificationDetail;
import com.carevoyage.verification.dto.VerificationDtos.VerificationRow;
import com.carevoyage.verification.entity.VerificationStatus;
import com.carevoyage.verification.service.VerificationService;

import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Identity verification")
public class VerificationController {
    private final VerificationService service;

    @GetMapping("/patient/verification")
    @PreAuthorize("hasAuthority('patient.self')")
    PatientVerification mine(@Me AuthUser me) {
        return service.ofPatient(me.patientId());
    }

    @PostMapping("/patient/verification/submit")
    @PreAuthorize("hasAuthority('patient.self')")
    PatientVerification submit(@Me AuthUser me) {
        return service.submit(me);
    }

    @GetMapping("/agency/verifications")
    @PreAuthorize("hasAuthority('verification.review')")
    PageResponse<VerificationRow> queue(@RequestParam(required = false) VerificationStatus status, @RequestParam(required = false) String q,
                                        @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return service.queue(status, q, page, size);
    }

    @GetMapping("/agency/verifications/{id}")
    @PreAuthorize("hasAuthority('verification.review')")
    VerificationDetail detail(@PathVariable UUID id, @Me AuthUser me) {
        return service.detail(me, id);
    }

    @PostMapping("/agency/verifications/{id}/start")
    @PreAuthorize("hasAuthority('verification.review')")
    VerificationDetail start(@PathVariable UUID id, @Me AuthUser me) {
        return service.start(me, id);
    }

    @PostMapping("/agency/verifications/{id}/approve")
    @PreAuthorize("hasAuthority('verification.review')")
    VerificationDetail approve(@PathVariable UUID id, @Me AuthUser me) {
        return service.approve(me, id);
    }

    @PostMapping("/agency/verifications/{id}/reject")
    @PreAuthorize("hasAuthority('verification.review')")
    VerificationDetail reject(@PathVariable UUID id, @Valid @RequestBody RejectRequest request, @Me AuthUser me) {
        return service.reject(me, id, request.reason());
    }

    @PostMapping("/agency/verifications/{id}/request-resubmission")
    @PreAuthorize("hasAuthority('verification.review')")
    VerificationDetail resubmission(@PathVariable UUID id, @Valid @RequestBody ResubmissionRequest request, @Me AuthUser me) {
        return service.requestResubmission(me, id, request);
    }
}
