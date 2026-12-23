package com.carevoyage.hospital.web;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.hospital.dto.HospitalDtos.AccreditationView;
import com.carevoyage.hospital.dto.HospitalDtos.DecisionRequest;
import com.carevoyage.hospital.dto.HospitalDtos.HospitalProfileView;
import com.carevoyage.hospital.dto.HospitalDtos.HospitalRequest;
import com.carevoyage.hospital.dto.HospitalDtos.PackageRequest;
import com.carevoyage.hospital.dto.HospitalDtos.PackageView;
import com.carevoyage.hospital.entity.AccreditationStatus;
import com.carevoyage.hospital.entity.PackageStatus;
import com.carevoyage.hospital.entity.ProfileDecision;
import com.carevoyage.hospital.entity.ProfileStatus;
import com.carevoyage.hospital.service.HospitalPackageService;
import com.carevoyage.hospital.service.HospitalService;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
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
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('hospital.approve')")
@io.swagger.v3.oas.annotations.tags.Tag(name = "Admin: providers")
public class AdminHospitalController {
    private final HospitalService hospitals;
    private final HospitalPackageService packages;

    @GetMapping("/hospitals")
    PageResponse<HospitalProfileView> list(@RequestParam(required = false) ProfileStatus status, @RequestParam(required = false) String q,
                                           @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return hospitals.search(status, q, page, size);
    }

    @PostMapping("/hospitals")
    @ResponseStatus(HttpStatus.CREATED)
    HospitalProfileView create(@Valid @RequestBody HospitalRequest request, @Me AuthUser me) {
        return hospitals.create(request, me);
    }

    @GetMapping("/hospitals/{id}")
    HospitalProfileView detail(@PathVariable UUID id) {
        return hospitals.profile(id);
    }

    @PutMapping("/hospitals/{id}")
    HospitalProfileView update(@PathVariable UUID id, @Valid @RequestBody HospitalRequest request, @Me AuthUser me) {
        return hospitals.update(id, request, me);
    }

    @GetMapping("/hospital-images/{id}")
    ResponseEntity<byte[]> image(@PathVariable UUID id, @Me AuthUser me) {
        return Photos.answer(hospitals.photo(id, me));
    }

    @PostMapping("/hospitals/{id}/submit")
    HospitalProfileView submit(@PathVariable UUID id, @Me AuthUser me) {
        return hospitals.submit(id, me);
    }

    @PostMapping("/hospitals/{id}/approve")
    HospitalProfileView approve(@PathVariable UUID id, @Me AuthUser me) {
        return hospitals.decide(id, ProfileDecision.APPROVE, null, me);
    }

    @PostMapping("/hospitals/{id}/reject")
    HospitalProfileView reject(@PathVariable UUID id, @Valid @RequestBody DecisionRequest request, @Me AuthUser me) {
        return hospitals.decide(id, ProfileDecision.REJECT, request.reason(), me);
    }

    @PostMapping("/hospitals/{id}/suspend")
    HospitalProfileView suspend(@PathVariable UUID id, @Valid @RequestBody DecisionRequest request, @Me AuthUser me) {
        return hospitals.decide(id, ProfileDecision.SUSPEND, request.reason(), me);
    }

    @GetMapping("/accreditations")
    List<AccreditationView> accreditations(@RequestParam(required = false) UUID hospitalId, @RequestParam(required = false) AccreditationStatus status) {
        return hospitals.accreditations(hospitalId, status);
    }

    @PostMapping("/accreditations/{id}/verify")
    AccreditationView verify(@PathVariable UUID id, @Me AuthUser me) {
        return hospitals.decideAccreditation(id, true, me);
    }

    @PostMapping("/accreditations/{id}/reject")
    AccreditationView rejectAccreditation(@PathVariable UUID id, @Me AuthUser me) {
        return hospitals.decideAccreditation(id, false, me);
    }

    @GetMapping("/packages")
    PageResponse<PackageView> packages(@RequestParam(required = false) PackageStatus status, @RequestParam(required = false) UUID hospitalId,
                                       @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return packages.search(status, hospitalId, page, size);
    }

    @PostMapping("/hospitals/{id}/packages")
    @ResponseStatus(HttpStatus.CREATED)
    PackageView addPackage(@PathVariable UUID id, @Valid @RequestBody PackageRequest request, @Me AuthUser me) {
        return packages.save(id, null, request, me);
    }

    @PutMapping("/hospitals/{id}/packages/{packageId}")
    PackageView updatePackage(@PathVariable UUID id, @PathVariable UUID packageId, @Valid @RequestBody PackageRequest request, @Me AuthUser me) {
        return packages.save(id, packageId, request, me);
    }

    @DeleteMapping("/hospitals/{id}/packages/{packageId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void archivePackage(@PathVariable UUID id, @PathVariable UUID packageId, @Me AuthUser me) {
        packages.archive(id, packageId, me);
    }

    @PostMapping("/packages/{id}/approve")
    PackageView approvePackage(@PathVariable UUID id, @Me AuthUser me) {
        return packages.decide(id, true, null, me);
    }

    @PostMapping("/packages/{id}/reject")
    PackageView rejectPackage(@PathVariable UUID id, @Valid @RequestBody DecisionRequest request, @Me AuthUser me) {
        return packages.decide(id, false, request.reason(), me);
    }
}
