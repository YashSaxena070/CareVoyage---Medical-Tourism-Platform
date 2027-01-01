package com.carevoyage.notification.channel;

import com.carevoyage.config.CareVoyageProperties;

import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

/** Sends through the API of Resend. The domain of the sender has to be verified there. */
@Component
@ConditionalOnProperty(name = "carevoyage.mail.enabled", havingValue = "true")
@ConditionalOnExpression("!'${carevoyage.mail.resend-api-key:}'.isBlank()")
public class ResendEmailSender implements EmailSender {
    /** Demo people have invented addresses. Messages to them would only harm the reputation of the sender. */
    private static final Pattern INVENTED = Pattern.compile("(?i).*[@.](example(\\.(com|net|org))?|test|invalid|localhost)");

    private final CareVoyageProperties properties;
    private final RestClient client;

    public ResendEmailSender(CareVoyageProperties properties, RestClient.Builder http) {
        this.properties = properties;
        SimpleClientHttpRequestFactory requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(Duration.ofSeconds(5));
        requests.setReadTimeout(Duration.ofSeconds(10));
        this.client = http.requestFactory(requests).baseUrl(properties.mail().resendBaseUrl()).defaultHeaders(h -> h.setBearerAuth(properties.mail().resendApiKey())).build();
    }

    @Override
    public String send(UUID id, String to, String title, String body, String link) {
        if (INVENTED.matcher(to).matches()) {
            throw new Refused("This address is invented and receives no email");
        }
        String url = link == null ? null : properties.publicUrl() + link;
        try {
            return client.post().uri("/emails").header("Idempotency-Key", id.toString()).contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("from", properties.mail().from(), "to", List.of(to), "subject", title, "text", EmailTemplate.text(body, url), "html", EmailTemplate.html(title, body, url)))
                    .retrieve().body(JsonNode.class).path("id").asString(null);
        } catch (RestClientResponseException e) {
            String problem = "Resend answered " + e.getStatusCode().value() + ": " + e.getResponseBodyAsString();
            // A wrong key or domain can be corrected and a busy service recovers. A message that is not valid stays invalid
            throw e.getStatusCode().value() == 400 || e.getStatusCode().value() == 422 ? new Refused(problem) : new IllegalStateException(problem, e);
        }
    }

    @Override
    public String name() {
        return "resend";
    }
}
