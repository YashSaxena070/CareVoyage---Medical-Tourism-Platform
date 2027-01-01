package com.carevoyage.medicaldocument.web;

import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DocumentReview;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DocumentView;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DownloadLink;
import com.carevoyage.medicaldocument.entity.DocumentCategory;
import com.carevoyage.medicaldocument.entity.DocumentType;
import com.carevoyage.medicaldocument.service.DocumentService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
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
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Documents")
public class DocumentController {
    private final DocumentService service;
    private final AccessPolicy policy;

    @GetMapping("/patient/documents")
    @PreAuthorize("hasAuthority('patient.self')")
    List<DocumentView> mine(@RequestParam(required = false) DocumentCategory category, @Me AuthUser me) {
        return service.ofPatient(me.patientId(), category);
    }

    @PostMapping(value = "/patient/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('patient.self')")
    @ResponseStatus(HttpStatus.CREATED)
    DocumentView upload(@RequestPart MultipartFile file, @RequestParam DocumentType type, @RequestParam(required = false) LocalDate reportDate, @Me AuthUser me) throws IOException {
        if (type.getCategory() == DocumentCategory.DISCHARGE) {
            throw ApiException.badRequest("TYPE_NOT_ALLOWED", "Use \"treatment record\" for papers from another hospital.");
        }
        return service.upload(me, me.patientId(), type, reportDate, String.valueOf(file.getOriginalFilename()), file.getBytes());
    }

    /** A better version of a document that was not accepted. */
    @PostMapping(value = "/patient/documents/{id}/replacement", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('patient.self')")
    @ResponseStatus(HttpStatus.CREATED)
    DocumentView replace(@PathVariable UUID id, @RequestPart MultipartFile file, @RequestParam(required = false) LocalDate reportDate, @Me AuthUser me) throws IOException {
        return service.replace(me, id, reportDate, String.valueOf(file.getOriginalFilename()), file.getBytes());
    }

    /** Readable, complete and of the right type. The agency gives no medical opinion. */
    @PostMapping("/agency/documents/{id}/review")
    @PreAuthorize("hasAuthority('verification.review')")
    DocumentView review(@PathVariable UUID id, @Valid @RequestBody DocumentReview request, @Me AuthUser me) {
        return service.review(me, id, request);
    }

    @DeleteMapping("/patient/documents/{id}")
    @PreAuthorize("hasAuthority('patient.self')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable UUID id, @Me AuthUser me) {
        service.delete(me, id);
    }

    @GetMapping("/agency/patients/{patientId}/documents")
    @PreAuthorize("hasAuthority('patient.read')")
    List<DocumentView> ofPatient(@PathVariable UUID patientId, @Me AuthUser me) {
        policy.requirePatientAccess(me, patientId);
        return service.ofPatient(patientId, null);
    }

    /** Visa letters, tickets and receipts the agency prepares for the patient. */
    @PostMapping(value = "/agency/patients/{patientId}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('patient.read')")
    @ResponseStatus(HttpStatus.CREATED)
    DocumentView uploadForPatient(@PathVariable UUID patientId, @RequestPart MultipartFile file, @RequestParam DocumentType type, @Me AuthUser me) throws IOException {
        policy.requirePatientAccess(me, patientId);
        if (type.getCategory() != DocumentCategory.TRAVEL && type != DocumentType.PAYMENT_RECEIPT) {
            throw ApiException.badRequest("TYPE_NOT_ALLOWED", "The agency adds travel papers and receipts only. Medical papers come from the patient or the hospital.");
        }
        return service.upload(me, patientId, type, null, String.valueOf(file.getOriginalFilename()), file.getBytes());
    }

    @GetMapping("/documents/{id}/download-url")
    ResponseEntity<DownloadLink> download(@PathVariable UUID id, @Me AuthUser me) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.download(me, id));
    }
}
