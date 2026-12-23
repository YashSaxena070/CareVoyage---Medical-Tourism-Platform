package com.carevoyage.consent.dto;

import com.carevoyage.consent.entity.ConsentType;

import org.jspecify.annotations.Nullable;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;

public final class ConsentDtos {
    private ConsentDtos() {
    }

    public record ConsentView(UUID id, ConsentType type, String statement, String policyVersion, @Nullable UUID hospitalId, @Nullable String hospitalName,
                              @Nullable UUID inquiryId, Instant grantedAt, @Nullable Instant revokedAt, boolean active, boolean revocable) {
    }

    public record GrantConsentRequest(@NotNull ConsentType type) {
    }
}
