package com.carevoyage.inquiry.web;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.inquiry.dto.InquiryDtos.AcceptCaseRequest;
import com.carevoyage.inquiry.dto.InquiryDtos.CaseDetail;
import com.carevoyage.inquiry.dto.InquiryDtos.CaseRow;
import com.carevoyage.inquiry.dto.InquiryDtos.ReasonRequest;
import com.carevoyage.inquiry.entity.CaseStatus;
import com.carevoyage.inquiry.service.CaseService;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DocumentView;
import com.carevoyage.medicaldocument.entity.DocumentType;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDate;
import java.util.UUID;

/** Forwarded cases for hospital staff and doctors. Every read and change checks hospital, doctor and consent. */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Hospital cases")
public class CaseController {
    private final CaseService service;

    @GetMapping("/hospital/inquiries")
    @PreAuthorize("hasAuthority('inquiry.hospital')")
    PageResponse<CaseRow> hospitalCases(@RequestParam(required = false) CaseStatus status, @RequestParam(required = false) String q,
                                        @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size, @Me AuthUser me) {
        return service.search(me, status, q, page, size);
    }

    @GetMapping("/hospital/inquiries/{caseId}")
    @PreAuthorize("hasAuthority('inquiry.hospital')")
    CaseDetail hospitalCase(@PathVariable UUID caseId, @Me AuthUser me) {
        return service.detail(me, caseId);
    }

    @PostMapping("/hospital/inquiries/{caseId}/accept")
    @PreAuthorize("hasAuthority('inquiry.hospital')")
    CaseDetail accept(@PathVariable UUID caseId, @Valid @RequestBody AcceptCaseRequest request, @Me AuthUser me) {
        return service.accept(me, caseId, request.doctorId());
    }

    @PostMapping("/hospital/inquiries/{caseId}/decline")
    @PreAuthorize("hasAuthority('inquiry.hospital')")
    CaseDetail decline(@PathVariable UUID caseId, @Valid @RequestBody ReasonRequest request, @Me AuthUser me) {
        return service.decline(me, caseId, request.reason());
    }

    @PostMapping("/hospital/inquiries/{caseId}/admit")
    @PreAuthorize("hasAuthority('inquiry.hospital')")
    CaseDetail admit(@PathVariable UUID caseId, @Me AuthUser me) {
        return service.admit(me, caseId);
    }

    @PostMapping("/hospital/inquiries/{caseId}/start-treatment")
    @PreAuthorize("hasAuthority('inquiry.hospital')")
    CaseDetail startTreatment(@PathVariable UUID caseId, @Me AuthUser me) {
        return service.startTreatment(me, caseId);
    }

    @PostMapping("/hospital/inquiries/{caseId}/discharge")
    @PreAuthorize("hasAuthority('inquiry.hospital')")
    CaseDetail discharge(@PathVariable UUID caseId, @Me AuthUser me) {
        return service.discharge(me, caseId);
    }

    @PostMapping(value = "/hospital/inquiries/{caseId}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('inquiry.hospital')")
    @ResponseStatus(HttpStatus.CREATED)
    DocumentView addDocument(@PathVariable UUID caseId, @RequestPart MultipartFile file, @RequestParam DocumentType type,
                             @RequestParam(required = false) LocalDate reportDate, @Me AuthUser me) throws IOException {
        return service.addDocument(me, caseId, type, reportDate, String.valueOf(file.getOriginalFilename()), file.getBytes());
    }

    @GetMapping("/doctor/cases")
    @PreAuthorize("hasAuthority('inquiry.clinical')")
    PageResponse<CaseRow> doctorCases(@RequestParam(required = false) CaseStatus status, @RequestParam(required = false) String q,
                                      @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size, @Me AuthUser me) {
        return service.search(me, status, q, page, size);
    }

    @GetMapping("/doctor/cases/{caseId}")
    @PreAuthorize("hasAuthority('inquiry.clinical')")
    CaseDetail doctorCase(@PathVariable UUID caseId, @Me AuthUser me) {
        return service.detail(me, caseId);
    }
}
