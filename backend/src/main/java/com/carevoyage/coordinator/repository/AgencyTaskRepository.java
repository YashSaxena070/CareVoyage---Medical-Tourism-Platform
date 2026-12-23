package com.carevoyage.coordinator.repository;

import com.carevoyage.coordinator.entity.AgencyTask;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface AgencyTaskRepository extends JpaRepository<AgencyTask, UUID> {
}
