package com.carevoyage.patient.web;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.patient.dto.PatientDtos.DataRequestDecision;
import com.carevoyage.patient.dto.PatientDtos.DataRequestView;
import com.carevoyage.patient.service.DataRightsService;

import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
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
@RequestMapping("/api/v1/admin/data-requests")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('settings.manage')")
@Tag(name = "Administration")
public class AdminDataRequestController {
    private final DataRightsService dataRights;

    @GetMapping
    List<DataRequestView> list() {
        return dataRights.open();
    }

    @PostMapping("/{id}/decide")
    DataRequestView decide(@PathVariable UUID id, @Valid @RequestBody DataRequestDecision decision, @Me AuthUser me) {
        return dataRights.decide(id, decision, me);
    }
}
