package com.carevoyage.notification.service;

import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.notification.entity.DeliveryStatus;
import com.carevoyage.notification.repository.NotificationRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
public class WhatsAppReceiptServiceImpl implements WhatsAppReceiptService {
    private final CareVoyageProperties properties;
    private final NotificationRepository notifications;
    private final JsonMapper json;

    @Override
    public String confirm(String verifyToken, String challenge) {
        String expected = properties.whatsapp().verifyToken();
        if (!StringUtils.hasText(expected) || !Hashing.constantTimeEquals(expected, verifyToken)) {
            throw ApiException.forbidden("The verify token is wrong.");
        }
        return challenge;
    }

    @Override
    @Transactional
    public void receive(byte[] body, String signature) {
        String secret = properties.whatsapp().appSecret();
        if (!StringUtils.hasText(secret) || signature == null || !Hashing.constantTimeEquals("sha256=" + Hashing.hmacSha256Hex(secret, body), signature)) {
            throw ApiException.forbidden("The signature is wrong.");
        }
        for (JsonNode entry : json.readTree(body).path("entry")) {
            for (JsonNode change : entry.path("changes")) {
                for (JsonNode status : change.path("value").path("statuses")) {
                    apply(status.path("id").asString(""), status.path("status").asString(""));
                }
            }
        }
    }

    private void apply(String messageId, String status) {
        notifications.findFirstByProviderMessageId(messageId).ifPresent(n -> {
            switch (status) {
                case "delivered", "read" -> n.setStatus(DeliveryStatus.DELIVERED);
                case "failed" -> n.setStatus(DeliveryStatus.FAILED);
                default -> {
                }
            }
        });
    }
}
