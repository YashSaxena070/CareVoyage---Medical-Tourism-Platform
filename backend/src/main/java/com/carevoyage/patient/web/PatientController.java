package com.carevoyage.patient.web;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.patient.dto.PatientDtos.DataRequestView;
import com.carevoyage.patient.dto.PatientDtos.DeletionRequest;
import com.carevoyage.patient.dto.PatientDtos.PatientDashboard;
import com.carevoyage.patient.dto.PatientDtos.PatientProfileView;
import com.carevoyage.patient.dto.PatientDtos.UpdateProfileRequest;
import com.carevoyage.patient.service.DataRightsService;
import com.carevoyage.patient.service.JourneyService.StageView;
import com.carevoyage.patient.service.JourneyService;
import com.carevoyage.patient.service.PatientService;

import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/patient")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('patient.self')")
@Tag(name = "Patient")
public class PatientController {
    private final PatientService patients;
    private final JourneyService journey;
    private final DataRightsService dataRights;

    @GetMapping("/dashboard")
    PatientDashboard dashboard(@Me AuthUser me) {
        return patients.dashboard(me);
    }

    @GetMapping("/profile")
    PatientProfileView profile(@Me AuthUser me) {
        return patients.profile(me.patientId());
    }

    @PutMapping("/profile")
    PatientProfileView update(@Valid @RequestBody UpdateProfileRequest request, @Me AuthUser me) {
        return patients.updateProfile(me, request);
    }

    @GetMapping("/timeline")
    List<StageView> timeline(@Me AuthUser me) {
        return journey.timeline(me.patientId());
    }

    @GetMapping("/data-export")
    ResponseEntity<Map<String, Object>> export(@Me AuthUser me) {
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"carevoyage-my-data.json\"")
                .cacheControl(CacheControl.noStore()).body(dataRights.export(me));
    }

    @GetMapping("/data-requests")
    List<DataRequestView> requests(@Me AuthUser me) {
        return dataRights.mine(me);
    }

    @PostMapping("/deletion-request")
    @ResponseStatus(HttpStatus.CREATED)
    DataRequestView requestDeletion(@Valid @RequestBody DeletionRequest request, @Me AuthUser me) {
        return dataRights.requestDeletion(me, request.note());
    }
}
