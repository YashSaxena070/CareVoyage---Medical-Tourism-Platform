package com.carevoyage.hospital.web;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.hospital.dto.HospitalDtos.AccreditationRequest;
import com.carevoyage.hospital.dto.HospitalDtos.AccreditationView;
import com.carevoyage.hospital.dto.HospitalDtos.HospitalProfileView;
import com.carevoyage.hospital.dto.HospitalDtos.HospitalRequest;
import com.carevoyage.hospital.dto.HospitalDtos.ImageView;
import com.carevoyage.hospital.dto.HospitalDtos.PackageRequest;
import com.carevoyage.hospital.dto.HospitalDtos.PackageView;
import com.carevoyage.hospital.service.HospitalPackageService;
import com.carevoyage.hospital.service.HospitalService;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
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
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.io.IOException;
import java.util.List;
import java.util.UUID;

/** The hospital's own profile. The hospital always comes from the signed-in account, never from the request. */
@RestController
@RequestMapping("/api/v1/hospital")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('hospital.manage')")
@io.swagger.v3.oas.annotations.tags.Tag(name = "Hospital")
public class HospitalProfileController {
    private final HospitalService hospitals;
    private final HospitalPackageService packages;

    @GetMapping("/profile")
    HospitalProfileView profile(@Me AuthUser me) {
        return hospitals.profile(me.hospitalId());
    }

    @PutMapping("/profile")
    HospitalProfileView update(@Valid @RequestBody HospitalRequest request, @Me AuthUser me) {
        return hospitals.update(me.hospitalId(), request, me);
    }

    @PostMapping("/profile/submit")
    HospitalProfileView submit(@Me AuthUser me) {
        return hospitals.submit(me.hospitalId(), me);
    }

    @PostMapping(value = "/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    ImageView addImage(@RequestPart MultipartFile file, @RequestParam @NotBlank @Size(max = 200) String caption, @Me AuthUser me) throws IOException {
        return hospitals.addImage(me.hospitalId(), String.valueOf(file.getOriginalFilename()), file.getBytes(), caption, me);
    }

    @GetMapping("/images/{id}")
    ResponseEntity<byte[]> image(@PathVariable UUID id, @Me AuthUser me) {
        return Photos.answer(hospitals.photo(id, me));
    }

    @DeleteMapping("/images/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void removeImage(@PathVariable UUID id, @Me AuthUser me) {
        hospitals.removeImage(me.hospitalId(), id, me);
    }

    @GetMapping("/accreditations")
    List<AccreditationView> accreditations(@Me AuthUser me) {
        return hospitals.accreditations(me.hospitalId(), null);
    }

    @PostMapping("/accreditations")
    @ResponseStatus(HttpStatus.CREATED)
    AccreditationView addAccreditation(@Valid @RequestBody AccreditationRequest request, @Me AuthUser me) {
        return hospitals.addAccreditation(me.hospitalId(), request, me);
    }

    @DeleteMapping("/accreditations/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void removeAccreditation(@PathVariable UUID id, @Me AuthUser me) {
        hospitals.removeAccreditation(me.hospitalId(), id, me);
    }

    @GetMapping("/packages")
    List<PackageView> packages(@Me AuthUser me) {
        return packages.ofHospital(me.hospitalId());
    }

    @PostMapping("/packages")
    @ResponseStatus(HttpStatus.CREATED)
    PackageView addPackage(@Valid @RequestBody PackageRequest request, @Me AuthUser me) {
        return packages.save(me.hospitalId(), null, request, me);
    }

    @PutMapping("/packages/{id}")
    PackageView updatePackage(@PathVariable UUID id, @Valid @RequestBody PackageRequest request, @Me AuthUser me) {
        return packages.save(me.hospitalId(), id, request, me);
    }

    @DeleteMapping("/packages/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void archivePackage(@PathVariable UUID id, @Me AuthUser me) {
        packages.archive(me.hospitalId(), id, me);
    }
}
