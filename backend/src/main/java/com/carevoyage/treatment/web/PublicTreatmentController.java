package com.carevoyage.treatment.web;

import com.carevoyage.common.web.PageResponse;
import com.carevoyage.treatment.dto.TreatmentDtos.SpecialtyView;
import com.carevoyage.treatment.dto.TreatmentDtos.TreatmentCard;
import com.carevoyage.treatment.dto.TreatmentDtos.TreatmentDetail;
import com.carevoyage.treatment.service.TreatmentService;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/public")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Public catalogue")
public class PublicTreatmentController {
    private final TreatmentService service;

    @GetMapping("/specialties")
    List<SpecialtyView> specialties() {
        return service.specialties();
    }

    @GetMapping("/treatments")
    PageResponse<TreatmentCard> treatments(@RequestParam(required = false) String q, @RequestParam(required = false) String specialty,
                                           @RequestParam(required = false) Boolean popular, @RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "24") int size) {
        return service.search(q, specialty, popular, false, page, size);
    }

    @GetMapping("/treatments/{slug}")
    TreatmentDetail treatment(@PathVariable String slug) {
        return service.detail(slug, false);
    }
}
