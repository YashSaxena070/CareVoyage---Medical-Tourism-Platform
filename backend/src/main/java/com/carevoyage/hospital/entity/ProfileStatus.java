package com.carevoyage.hospital.entity;

import com.carevoyage.common.error.ApiException;

import org.springframework.util.StringUtils;

import java.util.EnumSet;
import java.util.Locale;
import java.util.Set;

/** Shared by hospitals and doctors. Only VERIFIED profiles are public. */
public enum ProfileStatus {
    DRAFT, PENDING_REVIEW, VERIFIED, REJECTED, SUSPENDED;

    /** An administrator's decision. Returns the new status or explains why it is not possible. */
    public ProfileStatus decide(ProfileDecision decision, String reason) {
        if (decision != ProfileDecision.APPROVE && !StringUtils.hasText(reason)) {
            throw ApiException.badRequest("REASON_REQUIRED", "Give a reason so that the hospital knows what to do next.");
        }
        return switch (decision) {
            case APPROVE -> require(EnumSet.of(PENDING_REVIEW, SUSPENDED), VERIFIED);
            case REJECT -> require(EnumSet.of(PENDING_REVIEW), REJECTED);
            case SUSPEND -> require(EnumSet.of(VERIFIED), SUSPENDED);
        };
    }

    public ProfileStatus submit() {
        return require(EnumSet.of(DRAFT, REJECTED), PENDING_REVIEW);
    }

    private ProfileStatus require(Set<ProfileStatus> allowed, ProfileStatus next) {
        if (!allowed.contains(this)) {
            throw ApiException.conflict("INVALID_STATUS", "This is not possible while the profile is " + name().toLowerCase(Locale.ROOT).replace('_', ' ') + ".");
        }
        return next;
    }
}
