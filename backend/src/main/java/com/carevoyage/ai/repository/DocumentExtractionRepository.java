package com.carevoyage.ai.repository;

import com.carevoyage.ai.entity.DocumentExtraction;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface DocumentExtractionRepository extends JpaRepository<DocumentExtraction, UUID> {
    Optional<DocumentExtraction> findFirstByDocumentIdOrderByCreatedAtDesc(UUID documentId);
}
