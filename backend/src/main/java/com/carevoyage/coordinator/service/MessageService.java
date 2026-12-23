package com.carevoyage.coordinator.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.coordinator.dto.CoordinatorDtos.ConversationView;
import com.carevoyage.coordinator.dto.CoordinatorDtos.MessageView;

import java.util.List;
import java.util.UUID;

public interface MessageService {
    /** Oldest first. Reading marks the other side's messages as read. */
    List<MessageView> read(AuthUser me, UUID patientId);

    MessageView send(AuthUser me, UUID patientId, String body);

    List<ConversationView> conversations(AuthUser me);
}
