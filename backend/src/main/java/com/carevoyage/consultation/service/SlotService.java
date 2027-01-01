package com.carevoyage.consultation.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.consultation.dto.ConsultationDtos.SlotRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.SlotView;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface SlotService {
    List<SlotView> list(AuthUser me, UUID doctorId, Instant from, Instant to);

    List<SlotView> add(AuthUser me, UUID doctorId, SlotRequest request);

    void remove(AuthUser me, UUID doctorId, UUID slotId);
}
