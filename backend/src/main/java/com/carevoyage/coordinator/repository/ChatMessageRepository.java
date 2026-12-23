package com.carevoyage.coordinator.repository;

import com.carevoyage.coordinator.entity.ChatMessage;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, UUID> {
    List<ChatMessage> findByConversationIdOrderByCreatedAtDesc(UUID conversationId, Pageable page);

    @Modifying
    @Query("update ChatMessage m set m.readAt = :now where m.conversationId = :id and m.fromPatient = :fromPatient and m.readAt is null")
    int markRead(@Param("id") UUID conversationId, @Param("fromPatient") boolean fromPatient, @Param("now") Instant now);

    long countByConversationIdAndFromPatientAndReadAtIsNull(UUID conversationId, boolean fromPatient);
}
