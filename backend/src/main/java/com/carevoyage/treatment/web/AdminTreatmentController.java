package com.carevoyage.treatment.web;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.treatment.dto.TreatmentDtos.TreatmentCard;
import com.carevoyage.treatment.dto.TreatmentDtos.TreatmentDetail;
import com.carevoyage.treatment.dto.TreatmentDtos.TreatmentRequest;
import com.carevoyage.treatment.service.TreatmentService;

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
@RequestMapping("/api/v1/admin/treatments")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('treatment.manage')")
@io.swagger.v3.oas.annotations.tags.Tag(name = "Admin: catalogue")
public class AdminTreatmentController {
    private final TreatmentService service;

    @GetMapping
    PageResponse<TreatmentCard> list(@RequestParam(required = false) String q, @RequestParam(required = false) String specialty,
                                     @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return service.search(q, specialty, null, true, page, size);
    }

    @GetMapping("/{slug}")
    TreatmentDetail detail(@PathVariable String slug) {
        return service.detail(slug, true);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    TreatmentDetail create(@Valid @RequestBody TreatmentRequest request, @Me AuthUser me) {
        return service.create(request, me);
    }

    @PutMapping("/{id}")
    TreatmentDetail update(@PathVariable UUID id, @Valid @RequestBody TreatmentRequest request, @Me AuthUser me) {
        return service.update(id, request, me);
    }
}
