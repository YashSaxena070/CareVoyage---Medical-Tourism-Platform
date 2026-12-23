package com.carevoyage.notification.web;

import com.carevoyage.notification.service.WhatsAppReceiptService;

import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Delivery receipts from Meta. Unsigned calls are refused. */
@RestController
@RequestMapping("/api/v1/webhooks/whatsapp")
@RequiredArgsConstructor
@Tag(name = "Webhooks")
public class WhatsAppWebhookController {
    private final WhatsAppReceiptService receipts;

    @GetMapping
    String subscribe(@RequestParam("hub.verify_token") String token, @RequestParam("hub.challenge") String challenge) {
        return receipts.confirm(token, challenge);
    }

    @PostMapping
    ResponseEntity<Void> receive(@RequestBody byte[] body, @RequestHeader(name = "X-Hub-Signature-256", required = false) String signature) {
        receipts.receive(body, signature);
        return ResponseEntity.ok().build();
    }
}
