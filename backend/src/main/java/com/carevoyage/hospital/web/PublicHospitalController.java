package com.carevoyage.hospital.web;

import com.carevoyage.common.web.PageResponse;
import com.carevoyage.hospital.dto.HospitalDtos.HospitalCard;
import com.carevoyage.hospital.dto.HospitalDtos.HospitalDetail;
import com.carevoyage.hospital.service.HospitalDirectoryService;
import com.carevoyage.hospital.service.Photo;

import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/public")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Public catalogue")
public class PublicHospitalController {
    private final HospitalDirectoryService directory;

    @GetMapping("/hospitals")
    PageResponse<HospitalCard> hospitals(@RequestParam(required = false) String q, @RequestParam(required = false) String city,
                                         @RequestParam(required = false) String specialty, @RequestParam(required = false) String treatment,
                                         @RequestParam(required = false) Boolean featured, @RequestParam(defaultValue = "0") int page,
                                         @RequestParam(defaultValue = "12") int size) {
        return directory.search(q, city, specialty, treatment, featured, page, size);
    }

    @GetMapping("/hospitals/{slug}")
    HospitalDetail hospital(@PathVariable String slug) {
        return directory.detail(slug);
    }

    @GetMapping("/hospital-cities")
    List<String> cities() {
        return directory.cities();
    }

    @GetMapping("/hospital-images/{id}")
    ResponseEntity<byte[]> image(@PathVariable UUID id) {
        Photo photo = directory.photo(id);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(photo.contentType())).cacheControl(CacheControl.maxAge(Duration.ofDays(1)).cachePublic()).body(photo.content());
    }
}
