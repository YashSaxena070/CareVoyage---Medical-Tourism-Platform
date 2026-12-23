package com.carevoyage.consultation.repository;

import com.carevoyage.consultation.entity.FollowUp;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface FollowUpRepository extends JpaRepository<FollowUp, UUID> {
}
