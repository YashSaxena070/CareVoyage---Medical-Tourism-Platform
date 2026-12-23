package com.carevoyage.coordinator.repository;

import com.carevoyage.coordinator.entity.InternalNote;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface InternalNoteRepository extends JpaRepository<InternalNote, UUID> {
    List<InternalNote> findByPatientIdOrderByCreatedAtDesc(UUID patientId, Pageable page);
}
