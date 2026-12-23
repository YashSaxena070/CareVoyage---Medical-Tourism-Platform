package com.carevoyage.inquiry.web;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.inquiry.dto.InquiryDtos.ConsentDecision;
import com.carevoyage.inquiry.dto.InquiryDtos.DocumentIdsRequest;
import com.carevoyage.inquiry.dto.InquiryDtos.InquiryDetail;
import com.carevoyage.inquiry.dto.InquiryDtos.InquiryRequest;
import com.carevoyage.inquiry.dto.InquiryDtos.InquirySummary;
import com.carevoyage.inquiry.dto.InquiryDtos.MissingDocumentsRequest;
import com.carevoyage.inquiry.dto.InquiryDtos.ProposeHospitalsRequest;
import com.carevoyage.inquiry.dto.InquiryDtos.ReasonRequest;
import com.carevoyage.inquiry.entity.InquiryStatus;
import com.carevoyage.inquiry.service.InquiryService;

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
@io.swagger.v3.oas.annotations.tags.Tag(name = "Inquiries")
public class InquiryController {
    private final InquiryService service;

    @GetMapping("/patient/inquiries")
    @PreAuthorize("hasAuthority('patient.self')")
    List<InquirySummary> mine(@Me AuthUser me) {
        return service.ofPatient(me.patientId());
    }

    @PostMapping("/patient/inquiries")
    @PreAuthorize("hasAuthority('patient.self')")
    @ResponseStatus(HttpStatus.CREATED)
    InquiryDetail create(@Valid @RequestBody InquiryRequest request, @Me AuthUser me) {
        return service.create(me, request);
    }

    @GetMapping("/patient/inquiries/{id}")
    @PreAuthorize("hasAuthority('patient.self')")
    InquiryDetail mine(@PathVariable UUID id, @Me AuthUser me) {
        return service.detail(me, id);
    }

    @PostMapping("/patient/inquiries/{id}/documents")
    @PreAuthorize("hasAuthority('patient.self')")
    InquiryDetail addDocuments(@PathVariable UUID id, @Valid @RequestBody DocumentIdsRequest request, @Me AuthUser me) {
        return service.addDocuments(me, id, request.documentIds());
    }

    @PostMapping("/patient/inquiries/{id}/consent")
    @PreAuthorize("hasAuthority('patient.self')")
    InquiryDetail consent(@PathVariable UUID id, @Valid @RequestBody ConsentDecision request, @Me AuthUser me) {
        return service.consent(me, id, request.hospitalIds());
    }

    @PostMapping("/patient/inquiries/{id}/cancel")
    @PreAuthorize("hasAuthority('patient.self')")
    InquiryDetail cancel(@PathVariable UUID id, @Valid @RequestBody ReasonRequest request, @Me AuthUser me) {
        return service.cancel(me, id, request.reason());
    }

    @GetMapping("/agency/inquiries")
    @PreAuthorize("hasAuthority('inquiry.triage')")
    PageResponse<InquirySummary> search(@RequestParam(required = false) InquiryStatus status, @RequestParam(required = false) String q,
                                        @RequestParam(required = false) UUID patientId, @RequestParam(defaultValue = "0") int page,
                                        @RequestParam(defaultValue = "20") int size, @Me AuthUser me) {
        return service.search(me, status, q, patientId, page, size);
    }

    @GetMapping("/agency/inquiries/{id}")
    @PreAuthorize("hasAuthority('inquiry.triage')")
    InquiryDetail detail(@PathVariable UUID id, @Me AuthUser me) {
        return service.detail(me, id);
    }

    @PostMapping("/agency/inquiries/{id}/request-documents")
    @PreAuthorize("hasAuthority('inquiry.triage')")
    InquiryDetail requestDocuments(@PathVariable UUID id, @Valid @RequestBody MissingDocumentsRequest request, @Me AuthUser me) {
        return service.requestDocuments(me, id, request);
    }

    @PostMapping("/agency/inquiries/{id}/propose-hospitals")
    @PreAuthorize("hasAuthority('inquiry.triage')")
    InquiryDetail propose(@PathVariable UUID id, @Valid @RequestBody ProposeHospitalsRequest request, @Me AuthUser me) {
        return service.proposeHospitals(me, id, request);
    }

    @PostMapping("/agency/inquiries/{id}/forward")
    @PreAuthorize("hasAuthority('inquiry.triage')")
    InquiryDetail forward(@PathVariable UUID id, @Me AuthUser me) {
        return service.forward(me, id);
    }

    @PostMapping("/agency/inquiries/{id}/close")
    @PreAuthorize("hasAuthority('inquiry.triage')")
    InquiryDetail close(@PathVariable UUID id, @Valid @RequestBody ReasonRequest request, @Me AuthUser me) {
        return service.close(me, id, request.reason());
    }
}
