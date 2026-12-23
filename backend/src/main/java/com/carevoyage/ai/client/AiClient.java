package com.carevoyage.ai.client;

import com.carevoyage.ai.dto.AiDtos;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.config.CareVoyageProperties;

import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.Objects;
import java.util.function.Supplier;

/** HTTP client for the isolated AI service. It is reachable only inside the private network and needs the internal token. */
@Slf4j
@Component
public class AiClient {
    public record Health(String status, String model, boolean ocr) {
    }

    public record Knowledge(String title, String text, String link) {
    }

    public record AssistantCall(List<AiDtos.AssistantTurn> messages, String language, List<Knowledge> knowledge) {
    }

    public record AssistantReply(String answer, List<AiDtos.SuggestedLink> links, String engine) {
    }

    public record TreatmentOption(String slug, String name, String specialty) {
    }

    public record DiscoveryCall(String query, String language, List<TreatmentOption> treatments, List<String> cities) {
    }

    public record DiscoveryReply(String treatmentSlug, String city, String explanation, String engine) {
    }

    public record Fact(String label, String value) {
    }

    public record ExplainCall(String language, String treatment, String country, boolean savingsLikely, List<Fact> facts) {
    }

    public record TextReply(String text, String engine) {
    }

    /** allowModel is true only with the patient's consent. Without it the service must stay with its built-in rules. */
    public record DraftCall(String purpose, String language, List<Fact> facts, String note, boolean allowModel) {
    }

    public record ExtractReply(String detectedType, BigDecimal confidence, List<AiDtos.ExtractedField> fields, List<String> summary, List<String> warnings, Integer pages, String engine) {
    }

    private final CareVoyageProperties.Ai config;
    private final RestClient client;
    private final RestClient quick;

    public AiClient(CareVoyageProperties properties, RestClient.Builder http) {
        this.config = properties.ai();
        this.client = build(http, config.timeout());
        this.quick = build(http, Duration.ofSeconds(2));
    }

    private RestClient build(RestClient.Builder http, Duration timeout) {
        SimpleClientHttpRequestFactory requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(Duration.ofSeconds(2));
        requests.setReadTimeout(timeout);
        return http.clone().requestFactory(requests).baseUrl(config.baseUrl()).defaultHeader("X-Internal-Token", config.internalToken()).build();
    }

    /** null when the service does not answer. */
    public Health health() {
        if (!config.enabled()) {
            return null;
        }
        try {
            return quick.get().uri("/health").retrieve().body(Health.class);
        } catch (RestClientException e) {
            return null;
        }
    }

    public AssistantReply assistant(AssistantCall call) {
        return post("/v1/assistant", call, AssistantReply.class);
    }

    public DiscoveryReply discover(DiscoveryCall call) {
        return post("/v1/discovery", call, DiscoveryReply.class);
    }

    public TextReply explain(ExplainCall call) {
        return post("/v1/cost-explainer", call, TextReply.class);
    }

    public TextReply draft(DraftCall call) {
        return post("/v1/message-draft", call, TextReply.class);
    }

    public ExtractReply extract(byte[] file, String contentType) {
        MultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
        HttpHeaders part = new HttpHeaders();
        part.setContentType(MediaType.parseMediaType(contentType));
        // The original file name can contain the patient's name, so it stays here
        form.add("file", new HttpEntity<>(new ByteArrayResource(file) {
            @Override
            public String getFilename() {
                return "document";
            }
        }, part));
        return call(() -> client.post().uri("/v1/documents/extract").contentType(MediaType.MULTIPART_FORM_DATA).body(form).retrieve().body(ExtractReply.class));
    }

    private <T> T post(String path, Object body, Class<T> type) {
        return call(() -> client.post().uri(path).contentType(MediaType.APPLICATION_JSON).body(body).retrieve().body(type));
    }

    private <T> T call(Supplier<T> request) {
        if (!config.enabled()) {
            throw unavailable();
        }
        try {
            return Objects.requireNonNull(request.get());
        } catch (RestClientException | NullPointerException e) {
            log.warn("The AI service did not answer as expected: {}", e.getMessage());
            throw unavailable();
        }
    }

    private static ApiException unavailable() {
        return new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AI_UNAVAILABLE", "The assistant is not available right now. Please try again later or contact us.");
    }
}
