package com.carevoyage.coordinator.service;

import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Who at the agency looks after a patient right now. */
@Component
@RequiredArgsConstructor
public class CareTeam {
    private final JdbcClient jdbc;
    private final UserRepository users;

    public Optional<User> coordinatorOf(UUID patientId) {
        return jdbc.sql("""
                        SELECT c.user_id FROM patient_assignments a JOIN coordinators c ON c.id = a.coordinator_id
                        WHERE a.patient_id = :id AND a.ended_at IS NULL""").param("id", patientId).query(UUID.class).optional().flatMap(users::findById);
    }

    /** The coordinator, or the administrators while nobody is assigned. */
    public List<User> responsibleFor(UUID patientId) {
        return coordinatorOf(patientId).map(List::of).orElseGet(() -> users.findActiveByRole(RoleCode.SUPER_ADMIN));
    }
}
