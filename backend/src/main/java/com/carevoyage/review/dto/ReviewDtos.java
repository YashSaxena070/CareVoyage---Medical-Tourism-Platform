package com.carevoyage.review.dto;

import com.carevoyage.review.entity.ReviewStatus;

import org.jspecify.annotations.Nullable;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class ReviewDtos {
    private ReviewDtos() {
    }

    public record ReviewView(UUID id, String displayName, @Nullable String countryName, int rating, String title, String body, @Nullable String hospitalSlug,
                             @Nullable String hospitalName, @Nullable String treatmentSlug, @Nullable String treatmentName, boolean publishConsent, ReviewStatus status,
                             Instant createdAt, boolean demo) {
    }

    public record ReviewRequest(@Min(1) @Max(5) int rating, @NotBlank @Size(max = 200) String title, @NotBlank @Size(max = 3000) String body,
                                @NotBlank @Size(max = 120) String displayName, boolean publishConsent) {
    }

    public record PatientReviews(List<ReviewView> reviews, boolean canReview, @Nullable String hospitalName) {
    }

    public record ModerationRequest(@NotNull Boolean publish) {
    }
}
