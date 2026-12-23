package com.carevoyage.doctor.web;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.doctor.dto.DoctorDtos.DoctorCard;
import com.carevoyage.doctor.dto.DoctorDtos.DoctorDetail;
import com.carevoyage.doctor.dto.DoctorDtos.DoctorProfileView;
import com.carevoyage.doctor.dto.DoctorDtos.DoctorRequest;
import com.carevoyage.doctor.service.DoctorDirectoryService;
import com.carevoyage.doctor.service.DoctorService;
import com.carevoyage.hospital.dto.HospitalDtos.DecisionRequest;
import com.carevoyage.hospital.entity.ProfileDecision;
import com.carevoyage.hospital.entity.ProfileStatus;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import java.util.UUID;

/** Public directory, hospital maintenance and administrator approval of doctors. */
public final class DoctorControllers {
    private DoctorControllers() {
    }

    @RestController
    @RequestMapping("/api/v1/public/doctors")
    @RequiredArgsConstructor
    @io.swagger.v3.oas.annotations.tags.Tag(name = "Public catalogue")
    static class PublicDoctorController {
        private final DoctorDirectoryService directory;

        @GetMapping
        PageResponse<DoctorCard> doctors(@RequestParam(required = false) String q, @RequestParam(required = false) String specialty,
                                         @RequestParam(required = false) String hospital, @RequestParam(required = false) String city,
                                         @RequestParam(required = false) String language, @RequestParam(required = false) Boolean featured,
                                         @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "12") int size) {
            return directory.search(q, specialty, hospital, city, language, featured, page, size);
        }

        @GetMapping("/{slug}")
        DoctorDetail doctor(@PathVariable String slug) {
            return directory.detail(slug);
        }
    }

    @RestController
    @RequestMapping("/api/v1/hospital/doctors")
    @RequiredArgsConstructor
    @PreAuthorize("hasAuthority('doctor.manage')")
    @io.swagger.v3.oas.annotations.tags.Tag(name = "Hospital")
    static class HospitalDoctorController {
        private final DoctorService service;

        @GetMapping
        PageResponse<DoctorProfileView> list(@RequestParam(required = false) String q, @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "50") int size, @Me AuthUser me) {
            return service.search(me.hospitalId(), null, q, page, size);
        }

        @PostMapping
        @ResponseStatus(HttpStatus.CREATED)
        DoctorProfileView create(@Valid @RequestBody DoctorRequest request, @Me AuthUser me) {
            return service.create(me.hospitalId(), request, me);
        }

        @GetMapping("/{id}")
        DoctorProfileView detail(@PathVariable UUID id, @Me AuthUser me) {
            return service.profile(me.hospitalId(), id);
        }

        @PutMapping("/{id}")
        DoctorProfileView update(@PathVariable UUID id, @Valid @RequestBody DoctorRequest request, @Me AuthUser me) {
            return service.update(me.hospitalId(), id, request, me);
        }

        @PostMapping("/{id}/submit")
        DoctorProfileView submit(@PathVariable UUID id, @Me AuthUser me) {
            return service.submit(me.hospitalId(), id, me);
        }
    }

    @RestController
    @RequestMapping("/api/v1/admin")
    @RequiredArgsConstructor
    @PreAuthorize("hasAuthority('doctor.approve')")
    @io.swagger.v3.oas.annotations.tags.Tag(name = "Admin: providers")
    static class AdminDoctorController {
        private final DoctorService service;

        @GetMapping("/doctors")
        PageResponse<DoctorProfileView> list(@RequestParam(required = false) UUID hospitalId, @RequestParam(required = false) ProfileStatus status,
                                             @RequestParam(required = false) String q, @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "20") int size) {
            return service.search(hospitalId, status, q, page, size);
        }

        @PostMapping("/hospitals/{hospitalId}/doctors")
        @ResponseStatus(HttpStatus.CREATED)
        DoctorProfileView create(@PathVariable UUID hospitalId, @Valid @RequestBody DoctorRequest request, @Me AuthUser me) {
            return service.create(hospitalId, request, me);
        }

        @GetMapping("/doctors/{id}")
        DoctorProfileView detail(@PathVariable UUID id) {
            return service.profile(null, id);
        }

        @PutMapping("/doctors/{id}")
        DoctorProfileView update(@PathVariable UUID id, @Valid @RequestBody DoctorRequest request, @Me AuthUser me) {
            return service.update(null, id, request, me);
        }

        @PostMapping("/doctors/{id}/submit")
        DoctorProfileView submit(@PathVariable UUID id, @Me AuthUser me) {
            return service.submit(null, id, me);
        }

        @PostMapping("/doctors/{id}/approve")
        DoctorProfileView approve(@PathVariable UUID id, @Me AuthUser me) {
            return service.decide(id, ProfileDecision.APPROVE, null, me);
        }

        @PostMapping("/doctors/{id}/reject")
        DoctorProfileView reject(@PathVariable UUID id, @Valid @RequestBody DecisionRequest request, @Me AuthUser me) {
            return service.decide(id, ProfileDecision.REJECT, request.reason(), me);
        }

        @PostMapping("/doctors/{id}/suspend")
        DoctorProfileView suspend(@PathVariable UUID id, @Valid @RequestBody DecisionRequest request, @Me AuthUser me) {
            return service.decide(id, ProfileDecision.SUSPEND, request.reason(), me);
        }
    }
}
