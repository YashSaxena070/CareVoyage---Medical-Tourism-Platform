package com.carevoyage.coordinator.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.coordinator.dto.CoordinatorDtos.AssignmentView;
import com.carevoyage.coordinator.dto.CoordinatorDtos.CoordinatorCard;
import com.carevoyage.coordinator.dto.CoordinatorDtos.CoordinatorUpdate;
import com.carevoyage.coordinator.dto.CoordinatorDtos.CoordinatorView;

import java.util.List;
import java.util.UUID;

public interface AssignmentService {
    /** Gives the patient a coordinator if there is none. Language first, then the lowest workload. */
    void ensureAssigned(UUID patientId, String reason);

    void assign(AuthUser admin, UUID patientId, UUID coordinatorId, String reason);

    List<CoordinatorView> coordinators();

    CoordinatorView update(AuthUser admin, UUID coordinatorId, CoordinatorUpdate request);

    boolean isAvailable(AuthUser me);

    void setAvailability(AuthUser me, boolean available);

    List<AssignmentView> history(UUID patientId);

    CoordinatorCard cardFor(UUID patientId);
}
