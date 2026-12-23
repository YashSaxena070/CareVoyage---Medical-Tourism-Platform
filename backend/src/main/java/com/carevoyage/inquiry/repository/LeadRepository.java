package com.carevoyage.inquiry.repository;

import com.carevoyage.inquiry.entity.Lead;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface LeadRepository extends JpaRepository<Lead, UUID> {
}
