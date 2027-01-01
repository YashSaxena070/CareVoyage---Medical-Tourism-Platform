package com.carevoyage.quotation.web;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.inquiry.dto.InquiryDtos.ReasonRequest;
import com.carevoyage.quotation.dto.QuotationDtos.QuotationComparison;
import com.carevoyage.quotation.dto.QuotationDtos.QuotationRequest;
import com.carevoyage.quotation.dto.QuotationDtos.QuotationView;
import com.carevoyage.quotation.dto.QuotationDtos.ValidityRequest;
import com.carevoyage.quotation.entity.QuotationStatus;
import com.carevoyage.quotation.service.QuotationService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Quotations")
public class QuotationController {
    private final QuotationService service;

    @GetMapping({"/patient/quotations", "/hospital/quotations", "/doctor/quotations", "/agency/quotations", "/admin/quotations"})
    @PreAuthorize("hasAnyAuthority('patient.self', 'inquiry.hospital', 'inquiry.clinical', 'inquiry.triage')")
    PageResponse<QuotationView> search(@RequestParam(required = false) QuotationStatus status, @RequestParam(required = false) UUID caseId, @RequestParam(required = false) UUID patientId,
                                       @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size, @Me AuthUser me) {
        return service.search(me, status, caseId, patientId, page, size);
    }

    @GetMapping("/patient/quotations/compare")
    @PreAuthorize("hasAuthority('patient.self')")
    QuotationComparison compare(@RequestParam UUID inquiryId, @Me AuthUser me) {
        return service.compare(me, inquiryId);
    }

    @GetMapping("/agency/quotations/compare")
    @PreAuthorize("hasAuthority('inquiry.triage')")
    QuotationComparison compareForAgency(@RequestParam UUID inquiryId, @Me AuthUser me) {
        return service.compare(me, inquiryId);
    }

    @PostMapping("/patient/quotations/{id}/accept")
    @PreAuthorize("hasAuthority('patient.self')")
    QuotationView accept(@PathVariable UUID id, @Me AuthUser me) {
        return service.accept(me, id);
    }

    @PostMapping("/patient/quotations/{id}/decline")
    @PreAuthorize("hasAuthority('patient.self')")
    QuotationView decline(@PathVariable UUID id, @Valid @RequestBody ReasonRequest request, @Me AuthUser me) {
        return service.decline(me, id, request.reason());
    }

    @GetMapping({"/quotations/{id}", "/hospital/quotations/{id}"})
    @PreAuthorize("hasAnyAuthority('patient.self', 'inquiry.hospital', 'inquiry.clinical', 'inquiry.triage')")
    QuotationView detail(@PathVariable UUID id, @Me AuthUser me) {
        return service.detail(me, id);
    }

    @GetMapping(value = "/quotations/{id}/pdf", produces = {MediaType.APPLICATION_PDF_VALUE, MediaType.APPLICATION_PROBLEM_JSON_VALUE})
    @PreAuthorize("hasAnyAuthority('patient.self', 'inquiry.hospital', 'inquiry.clinical', 'inquiry.triage')")
    ResponseEntity<byte[]> pdf(@PathVariable UUID id, @Me AuthUser me) {
        return service.pdf(me, id).asDownload();
    }

    @PostMapping({"/hospital/quotations", "/admin/quotations"})
    @PreAuthorize("hasAuthority('quotation.write')")
    @ResponseStatus(HttpStatus.CREATED)
    QuotationView create(@Valid @RequestBody QuotationRequest request, @Me AuthUser me) {
        return service.create(me, request);
    }

    @PutMapping({"/hospital/quotations/{id}", "/admin/quotations/{id}"})
    @PreAuthorize("hasAuthority('quotation.write')")
    QuotationView update(@PathVariable UUID id, @Valid @RequestBody QuotationRequest request, @Me AuthUser me) {
        return service.update(me, id, request);
    }

    @DeleteMapping({"/hospital/quotations/{id}", "/admin/quotations/{id}"})
    @PreAuthorize("hasAuthority('quotation.write')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteDraft(@PathVariable UUID id, @Me AuthUser me) {
        service.deleteDraft(me, id);
    }

    @PostMapping({"/hospital/quotations/{id}/send", "/admin/quotations/{id}/send"})
    @PreAuthorize("hasAuthority('quotation.write')")
    QuotationView send(@PathVariable UUID id, @Me AuthUser me) {
        return service.send(me, id);
    }

    @PostMapping({"/hospital/quotations/{id}/confirm", "/admin/quotations/{id}/confirm"})
    @PreAuthorize("hasAuthority('quotation.write')")
    QuotationView confirmPrices(@PathVariable UUID id, @Me AuthUser me) {
        return service.confirm(me, id);
    }

    @PutMapping({"/hospital/quotations/{id}/validity", "/admin/quotations/{id}/validity"})
    @PreAuthorize("hasAuthority('quotation.write')")
    QuotationView changeValidity(@PathVariable UUID id, @Valid @RequestBody ValidityRequest request, @Me AuthUser me) {
        return service.changeValidity(me, id, request.validUntil());
    }

    @PostMapping({"/hospital/quotations/{id}/withdraw", "/admin/quotations/{id}/withdraw"})
    @PreAuthorize("hasAuthority('quotation.write')")
    QuotationView withdraw(@PathVariable UUID id, @Valid @RequestBody ReasonRequest request, @Me AuthUser me) {
        return service.withdraw(me, id, request.reason());
    }

    @PostMapping("/doctor/quotations/{id}/confirm")
    @PreAuthorize("hasAuthority('quotation.confirm')")
    QuotationView confirmClinically(@PathVariable UUID id, @Me AuthUser me) {
        return service.confirm(me, id);
    }
}
