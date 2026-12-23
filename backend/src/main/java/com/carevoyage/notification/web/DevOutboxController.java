package com.carevoyage.notification.web;

import com.carevoyage.notification.channel.DevOutbox;

import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Lets developers and tests read one-time codes. Exists only in the dev and test profiles, and only while no mail server is used. */
@RestController
@Profile({"dev", "test"})
@ConditionalOnProperty(name = "carevoyage.mail.enabled", havingValue = "false", matchIfMissing = true)
@RequiredArgsConstructor
@Tag(name = "Development")
public class DevOutboxController {
    private final DevOutbox outbox;

    @GetMapping("/api/v1/dev/outbox")
    List<DevOutbox.OutboxEmail> list(@RequestParam(required = false) String recipient) {
        return outbox.find(recipient);
    }
}
