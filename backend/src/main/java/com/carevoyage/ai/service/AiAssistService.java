package com.carevoyage.ai.service;

import com.carevoyage.ai.dto.AiDtos.AssistantAnswer;
import com.carevoyage.ai.dto.AiDtos.AssistantRequest;
import com.carevoyage.ai.dto.AiDtos.CostExplanation;
import com.carevoyage.ai.dto.AiDtos.CostQuestion;
import com.carevoyage.ai.dto.AiDtos.DiscoveryAnswer;
import com.carevoyage.ai.dto.AiDtos.DiscoveryRequest;
import com.carevoyage.ai.dto.AiDtos.DraftRequest;
import com.carevoyage.ai.dto.AiDtos.DraftView;
import com.carevoyage.ai.dto.AiDtos.ExtractionView;
import com.carevoyage.ai.dto.AiDtos.InquiryChecklist;
import com.carevoyage.common.security.AuthUser;

import java.util.List;
import java.util.UUID;

public interface AiAssistService {
    /** General questions about the service. It knows the public pages only and never a patient's file. */
    AssistantAnswer ask(AssistantRequest request);

    /** Turns a wish in plain words into a search of the verified directory. */
    DiscoveryAnswer discover(DiscoveryRequest request);

    CostExplanation explain(CostQuestion question);

    ExtractionView extract(AuthUser me, UUID documentId);

    /** Latest result, or null when the document was never processed. */
    ExtractionView latest(AuthUser me, UUID documentId);

    /** Compares the uploaded papers with the checklist of the specialty. Works without any AI. */
    List<InquiryChecklist> checklist(AuthUser me, UUID patientId);

    DraftView draft(AuthUser me, DraftRequest request);
}
