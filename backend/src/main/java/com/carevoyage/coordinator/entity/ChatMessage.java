package com.carevoyage.coordinator.entity;

import com.carevoyage.common.crypto.EncryptedString;
import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "messages")
public class ChatMessage extends BaseEntity {
    private UUID conversationId;
    private UUID senderId;
    private boolean fromPatient;

    @Convert(converter = EncryptedString.class)
    private String body;
    private Instant readAt;
}
