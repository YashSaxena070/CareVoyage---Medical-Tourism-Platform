package com.carevoyage.hospital.web;

import com.carevoyage.hospital.service.Photo;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

import java.time.Duration;

/** The answer with a photo for people who are signed in. Only their own browser may keep it. */
final class Photos {

    private Photos() {
    }

    static ResponseEntity<byte[]> answer(Photo photo) {
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(photo.contentType())).cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePrivate()).body(photo.content());
    }
}
