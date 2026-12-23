package com.carevoyage.notification.channel;

import com.carevoyage.config.CareVoyageProperties;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;

import java.util.List;
import java.util.Map;

/** WhatsApp Business Cloud API. Uses one approved template with two parameters: the title and the link. */
@Component
@RequiredArgsConstructor
public class WhatsAppSender {
    private final CareVoyageProperties properties;
    private final RestClient.Builder http;

    public String send(String phone, String title, String link) {
        CareVoyageProperties.WhatsApp config = properties.whatsapp();
        if (!config.enabled()) {
            throw new IllegalStateException("WhatsApp is not configured");
        }
        Map<String, Object> body = Map.of(
                "messaging_product", "whatsapp",
                "to", phone.replaceAll("[^0-9]", ""),
                "type", "template",
                "template", Map.of("name", config.templateName(), "language", Map.of("code", "en"),
                        "components", List.of(Map.of("type", "body", "parameters", List.of(
                                Map.of("type", "text", "text", title),
                                Map.of("type", "text", "text", properties.publicUrl() + (link == null ? "" : link)))))));
        JsonNode reply = http.clone().baseUrl(config.baseUrl()).build().post().uri("/{id}/messages", config.phoneNumberId())
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + config.accessToken()).contentType(MediaType.APPLICATION_JSON)
                .body(body).retrieve().body(JsonNode.class);
        return reply == null ? null : reply.path("messages").path(0).path("id").asString(null);
    }

    public String name() {
        return "whatsapp-cloud";
    }
}
