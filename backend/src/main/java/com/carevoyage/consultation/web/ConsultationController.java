package com.carevoyage.consultation.web;

import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.consultation.dto.ConsultationDtos.AssessmentRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.ConsultationView;
import com.carevoyage.consultation.dto.ConsultationDtos.JoinLink;
import com.carevoyage.consultation.dto.ConsultationDtos.ProposeConsultationRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.RescheduleRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.SelectSlotRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.SlotRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.SlotView;
import com.carevoyage.consultation.entity.ConsultationStatus;
import com.carevoyage.consultation.service.ConsultationService;
import com.carevoyage.consultation.service.SlotService;
import com.carevoyage.inquiry.dto.InquiryDtos.ReasonRequest;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Consultations")
public class ConsultationController {
    private final ConsultationService service;
    private final SlotService slots;
    private final AccessPolicy policy;

    @GetMapping("/patient/consultations")
    @PreAuthorize("hasAuthority('patient.self')")
    List<ConsultationView> mine(@Me AuthUser me) {
        return service.ofPatient(me, me.patientId());
    }

    @GetMapping("/agency/patients/{patientId}/consultations")
    @PreAuthorize("hasAuthority('patient.read')")
    List<ConsultationView> ofPatient(@PathVariable UUID patientId, @Me AuthUser me) {
        policy.requirePatientAccess(me, patientId);
        return service.ofPatient(me, patientId);
    }

    @PostMapping("/patient/consultations/{id}/select-slot")
    @PreAuthorize("hasAuthority('patient.self')")
    ConsultationView select(@PathVariable UUID id, @Valid @RequestBody SelectSlotRequest request, @Me AuthUser me) {
        return service.selectSlot(me, id, request.slotId());
    }

    @PostMapping("/patient/consultations/{id}/other-times")
    @PreAuthorize("hasAuthority('patient.self')")
    ConsultationView otherTimes(@PathVariable UUID id, @Valid @RequestBody ReasonRequest request, @Me AuthUser me) {
        return service.requestOtherTimes(me, id, request.reason());
    }

    @PostMapping({"/hospital/consultations/{id}/reschedule", "/doctor/consultations/{id}/reschedule"})
    @PreAuthorize("hasAuthority('consultation.propose')")
    ConsultationView reschedule(@PathVariable UUID id, @Valid @RequestBody RescheduleRequest request, @Me AuthUser me) {
        return service.reschedule(me, id, request.slotId(), request.reason());
    }

    @PostMapping("/consultations/{id}/cancel")
    ConsultationView cancel(@PathVariable UUID id, @Valid @RequestBody ReasonRequest request, @Me AuthUser me) {
        return service.cancel(me, id, request.reason());
    }

    @PostMapping("/consultations/{id}/join")
    ResponseEntity<JoinLink> join(@PathVariable UUID id, @Me AuthUser me) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.join(me, id));
    }

    @GetMapping({"/hospital/consultations", "/doctor/consultations", "/agency/consultations"})
    @PreAuthorize("hasAnyAuthority('inquiry.hospital', 'inquiry.clinical', 'inquiry.triage')")
    PageResponse<ConsultationView> search(@RequestParam(required = false) ConsultationStatus status, @RequestParam(required = false) UUID caseId,
                                          @RequestParam(defaultValue = "false") boolean upcoming, @RequestParam(defaultValue = "0") int page,
                                          @RequestParam(defaultValue = "20") int size, @Me AuthUser me) {
        return service.search(me, status, caseId, upcoming, page, size);
    }

    @PostMapping({"/hospital/inquiries/{caseId}/propose-consultation", "/doctor/cases/{caseId}/propose-consultation"})
    @PreAuthorize("hasAuthority('consultation.propose')")
    @ResponseStatus(HttpStatus.CREATED)
    ConsultationView propose(@PathVariable UUID caseId, @Valid @RequestBody ProposeConsultationRequest request, @Me AuthUser me) {
        return service.propose(me, caseId, request);
    }

    @GetMapping("/hospital/doctors/{doctorId}/slots")
    @PreAuthorize("hasAuthority('consultation.propose')")
    List<SlotView> hospitalSlots(@PathVariable UUID doctorId, @RequestParam(required = false) Instant from, @RequestParam(required = false) Instant to, @Me AuthUser me) {
        return slots.list(me, doctorId, from, to);
    }

    @PostMapping("/hospital/doctors/{doctorId}/slots")
    @PreAuthorize("hasAuthority('consultation.propose')")
    @ResponseStatus(HttpStatus.CREATED)
    List<SlotView> addHospitalSlots(@PathVariable UUID doctorId, @Valid @RequestBody SlotRequest request, @Me AuthUser me) {
        return slots.add(me, doctorId, request);
    }

    @DeleteMapping("/hospital/doctors/{doctorId}/slots/{slotId}")
    @PreAuthorize("hasAuthority('consultation.propose')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void removeHospitalSlot(@PathVariable UUID doctorId, @PathVariable UUID slotId, @Me AuthUser me) {
        slots.remove(me, doctorId, slotId);
    }

    @GetMapping("/doctor/slots")
    @PreAuthorize("hasAuthority('consultation.propose')")
    List<SlotView> ownSlots(@RequestParam(required = false) Instant from, @RequestParam(required = false) Instant to, @Me AuthUser me) {
        return slots.list(me, me.doctorId(), from, to);
    }

    @PostMapping("/doctor/slots")
    @PreAuthorize("hasAuthority('consultation.propose')")
    @ResponseStatus(HttpStatus.CREATED)
    List<SlotView> addOwnSlots(@Valid @RequestBody SlotRequest request, @Me AuthUser me) {
        return slots.add(me, me.doctorId(), request);
    }

    @DeleteMapping("/doctor/slots/{slotId}")
    @PreAuthorize("hasAuthority('consultation.propose')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void removeOwnSlot(@PathVariable UUID slotId, @Me AuthUser me) {
        slots.remove(me, me.doctorId(), slotId);
    }

    @PostMapping("/doctor/consultations/{id}/start")
    @PreAuthorize("hasAuthority('consultation.conduct')")
    ConsultationView start(@PathVariable UUID id, @Me AuthUser me) {
        return service.start(me, id);
    }

    @PostMapping("/doctor/consultations/{id}/complete")
    @PreAuthorize("hasAuthority('consultation.conduct')")
    ConsultationView complete(@PathVariable UUID id, @Me AuthUser me) {
        return service.complete(me, id);
    }

    @PostMapping("/doctor/consultations/{id}/no-show")
    @PreAuthorize("hasAuthority('consultation.conduct')")
    ConsultationView noShow(@PathVariable UUID id, @Me AuthUser me) {
        return service.noShow(me, id);
    }

    @PostMapping("/doctor/consultations/{id}/assessment")
    @PreAuthorize("hasAuthority('consultation.conduct')")
    ConsultationView assess(@PathVariable UUID id, @Valid @RequestBody AssessmentRequest request, @Me AuthUser me) {
        return service.assess(me, id, request);
    }
}
