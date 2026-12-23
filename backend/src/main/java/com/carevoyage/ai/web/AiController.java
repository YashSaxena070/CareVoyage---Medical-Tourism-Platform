package com.carevoyage.ai.web;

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
import com.carevoyage.ai.service.AiAssistService;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/ai")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "AI assistance", description = "Informational only. Never a diagnosis and never a replacement for medical advice.")
public class AiController {
    private final AiAssistService ai;

    @PostMapping("/assistant")
    AssistantAnswer ask(@Valid @RequestBody AssistantRequest request) {
        return ai.ask(request);
    }

    @PostMapping("/hospital-discovery")
    DiscoveryAnswer discover(@Valid @RequestBody DiscoveryRequest request) {
        return ai.discover(request);
    }

    @PostMapping("/cost-explainer")
    CostExplanation explain(@Valid @RequestBody CostQuestion question) {
        return ai.explain(question);
    }

    @PostMapping("/documents/{id}/extract")
    @PreAuthorize("hasAuthority('ai.assist')")
    ExtractionView extract(@PathVariable UUID id, @Me AuthUser me) {
        return ai.extract(me, id);
    }

    @GetMapping("/documents/{id}/extraction")
    @PreAuthorize("hasAuthority('ai.assist')")
    ResponseEntity<ExtractionView> latest(@PathVariable UUID id, @Me AuthUser me) {
        ExtractionView view = ai.latest(me, id);
        return view == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(view);
    }

    @GetMapping("/patients/{id}/missing-documents")
    @PreAuthorize("hasAnyAuthority('ai.assist', 'patient.self')")
    List<InquiryChecklist> checklist(@PathVariable UUID id, @Me AuthUser me) {
        return ai.checklist(me, id);
    }

    @PostMapping("/message-draft")
    @PreAuthorize("hasAuthority('ai.assist')")
    DraftView draft(@Valid @RequestBody DraftRequest request, @Me AuthUser me) {
        return ai.draft(me, request);
    }
}
