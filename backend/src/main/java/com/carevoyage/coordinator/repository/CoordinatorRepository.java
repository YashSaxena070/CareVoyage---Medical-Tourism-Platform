package com.carevoyage.coordinator.repository;

import com.carevoyage.coordinator.entity.Coordinator;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface CoordinatorRepository extends JpaRepository<Coordinator, UUID> {
    Optional<Coordinator> findByUserId(UUID userId);
}
