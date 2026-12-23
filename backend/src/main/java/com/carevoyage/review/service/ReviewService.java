package com.carevoyage.review.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.review.dto.ReviewDtos.PatientReviews;
import com.carevoyage.review.dto.ReviewDtos.ReviewRequest;
import com.carevoyage.review.dto.ReviewDtos.ReviewView;
import com.carevoyage.review.entity.ReviewStatus;

import java.util.UUID;

public interface ReviewService {
    PageResponse<ReviewView> published(String hospital, String treatment, int page, int size);

    PatientReviews ofPatient(UUID patientId);

    ReviewView submit(AuthUser me, ReviewRequest request);

    PageResponse<ReviewView> search(ReviewStatus status, int page, int size);

    ReviewView moderate(UUID id, boolean publish, AuthUser actor);
}
