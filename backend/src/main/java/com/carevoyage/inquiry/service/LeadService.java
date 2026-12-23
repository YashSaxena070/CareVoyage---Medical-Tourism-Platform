package com.carevoyage.inquiry.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.inquiry.dto.LeadDtos.LeadRequest;
import com.carevoyage.inquiry.dto.LeadDtos.LeadUpdateRequest;
import com.carevoyage.inquiry.dto.LeadDtos.LeadView;
import com.carevoyage.inquiry.entity.LeadStatus;

import java.util.UUID;

public interface LeadService {
    void submit(LeadRequest request);

    PageResponse<LeadView> search(LeadStatus status, String q, int page, int size);

    LeadView update(UUID id, LeadUpdateRequest request, AuthUser actor);
}
