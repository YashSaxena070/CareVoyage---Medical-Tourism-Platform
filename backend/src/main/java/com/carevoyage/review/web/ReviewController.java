package com.carevoyage.review.web;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.review.dto.ReviewDtos.ModerationRequest;
import com.carevoyage.review.dto.ReviewDtos.PatientReviews;
import com.carevoyage.review.dto.ReviewDtos.ReviewRequest;
import com.carevoyage.review.dto.ReviewDtos.ReviewView;
import com.carevoyage.review.entity.ReviewStatus;
import com.carevoyage.review.service.ReviewService;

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
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Reviews")
public class ReviewController {
    private final ReviewService service;

    @GetMapping("/public/reviews")
    PageResponse<ReviewView> published(@RequestParam(required = false) String hospital, @RequestParam(required = false) String treatment,
                                       @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "12") int size) {
        return service.published(hospital, treatment, page, size);
    }

    @GetMapping("/patient/reviews")
    @PreAuthorize("hasAuthority('patient.self')")
    PatientReviews mine(@Me AuthUser me) {
        return service.ofPatient(me.patientId());
    }

    @PostMapping("/patient/reviews")
    @PreAuthorize("hasAuthority('patient.self')")
    @ResponseStatus(HttpStatus.CREATED)
    ReviewView submit(@Valid @RequestBody ReviewRequest request, @Me AuthUser me) {
        return service.submit(me, request);
    }

    @GetMapping("/admin/reviews")
    @PreAuthorize("hasAuthority('review.moderate')")
    PageResponse<ReviewView> search(@RequestParam(required = false) ReviewStatus status, @RequestParam(defaultValue = "0") int page,
                                    @RequestParam(defaultValue = "20") int size) {
        return service.search(status, page, size);
    }

    @PostMapping("/admin/reviews/{id}/moderate")
    @PreAuthorize("hasAuthority('review.moderate')")
    ReviewView moderate(@PathVariable UUID id, @Valid @RequestBody ModerationRequest request, @Me AuthUser me) {
        return service.moderate(id, request.publish(), me);
    }
}
