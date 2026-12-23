package com.carevoyage.inquiry.web;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.inquiry.dto.LeadDtos.LeadRequest;
import com.carevoyage.inquiry.dto.LeadDtos.LeadUpdateRequest;
import com.carevoyage.inquiry.dto.LeadDtos.LeadView;
import com.carevoyage.inquiry.entity.LeadStatus;
import com.carevoyage.inquiry.service.LeadService;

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

import jakarta.validation.Valid;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Website enquiries")
public class LeadController {
    private final LeadService service;

    @PostMapping("/public/leads")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void submit(@Valid @RequestBody LeadRequest request) {
        service.submit(request);
    }

    @GetMapping("/agency/leads")
    @PreAuthorize("hasAuthority('lead.manage')")
    PageResponse<LeadView> list(@RequestParam(required = false) LeadStatus status, @RequestParam(required = false) String q,
                                @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return service.search(status, q, page, size);
    }

    @PutMapping("/agency/leads/{id}")
    @PreAuthorize("hasAuthority('lead.manage')")
    LeadView update(@PathVariable UUID id, @Valid @RequestBody LeadUpdateRequest request, @Me AuthUser me) {
        return service.update(id, request, me);
    }
}
