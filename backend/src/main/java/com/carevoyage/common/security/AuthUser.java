package com.carevoyage.common.security;

import com.carevoyage.user.entity.RoleCode;

import java.util.Set;
import java.util.UUID;

/** The signed-in account with everything needed for resource-level checks. */
public record AuthUser(UUID id, String email, String fullName, RoleCode role, Set<String> permissions, UUID patientId,
                       UUID hospitalId, UUID doctorId, UUID coordinatorId, UUID travelPartnerId, UUID sessionId) {

    public boolean is(RoleCode code) {
        return role == code;
    }

    public boolean isAdmin() {
        return role == RoleCode.SUPER_ADMIN;
    }

    public boolean can(String permission) {
        return permissions.contains(permission);
    }

    public AuthUser withSession(UUID session) {
        return new AuthUser(id, email, fullName, role, permissions, patientId, hospitalId, doctorId, coordinatorId,
                travelPartnerId, session);
    }
}
