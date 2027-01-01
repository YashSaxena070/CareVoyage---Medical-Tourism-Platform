package com.carevoyage.notification.web;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.notification.dto.NotificationDtos.DeliveryView;
import com.carevoyage.notification.dto.NotificationDtos.EmailChoices;
import com.carevoyage.notification.dto.NotificationDtos.EmailChoicesRequest;
import com.carevoyage.notification.dto.NotificationDtos.NotificationFeed;
import com.carevoyage.notification.entity.DeliveryStatus;
import com.carevoyage.notification.service.NotificationService;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@Tag(name = "Notifications")
public class NotificationController {
    private final NotificationService service;

    @GetMapping("/api/v1/notifications")
    NotificationFeed feed(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size, @Me AuthUser me) {
        return service.feed(me.id(), page, size);
    }

    @PostMapping("/api/v1/notifications/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void read(@PathVariable UUID id, @Me AuthUser me) {
        service.markRead(me.id(), id);
    }

    @PostMapping("/api/v1/notifications/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void readAll(@Me AuthUser me) {
        service.markRead(me.id(), null);
    }

    @GetMapping("/api/v1/notifications/email-choices")
    EmailChoices emailChoices(@Me AuthUser me) {
        return service.emailChoices(me);
    }

    @PutMapping("/api/v1/notifications/email-choices")
    EmailChoices chooseEmails(@Valid @RequestBody EmailChoicesRequest request, @Me AuthUser me) {
        return service.chooseEmails(me, request.emailOff());
    }

    @PostMapping("/api/v1/admin/notification-deliveries/{id}/send-again")
    @PreAuthorize("hasAuthority('settings.manage')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void sendAgain(@PathVariable UUID id, @Me AuthUser me) {
        service.sendAgain(me, id);
    }

    @GetMapping("/api/v1/admin/notification-deliveries")
    @PreAuthorize("hasAuthority('settings.manage')")
    PageResponse<DeliveryView> deliveries(@RequestParam(required = false) DeliveryStatus status,
                                          @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return service.deliveries(status, page, size);
    }
}
