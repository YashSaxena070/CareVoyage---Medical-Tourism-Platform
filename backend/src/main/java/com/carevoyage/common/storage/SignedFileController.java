package com.carevoyage.common.storage;

import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;

/** Serves development files. In production the signed link points straight at S3 and this class is absent. */
@RestController
@RequiredArgsConstructor
@ConditionalOnProperty(name = "carevoyage.storage.provider", havingValue = "local")
@Tag(name = "Files")
public class SignedFileController {
    private final LocalObjectStorage storage;

    @GetMapping("/api/v1/files/{token}")
    ResponseEntity<byte[]> download(@PathVariable String token) {
        LocalObjectStorage.SignedFile file = storage.verify(token);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().filename(file.filename(), StandardCharsets.UTF_8).build().toString())
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'; sandbox")
                .cacheControl(CacheControl.noStore())
                .body(storage.get(file.key()));
    }
}
