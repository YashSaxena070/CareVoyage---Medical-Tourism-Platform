package com.carevoyage.config;

import com.carevoyage.support.Api;
import com.carevoyage.support.ApiTest;

import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** The OpenAPI document is also the source of the types that the website uses. */
class ApiDocumentationIT extends ApiTest {
    @Test
    void everyEndpointIsDescribedInAGroup() {
        Api.Reply docs = journey.visitor().page("/v3/api-docs").expect(200);
        List<String> ungrouped = new ArrayList<>();
        docs.at("/paths").properties().forEach(path -> path.getValue().properties().forEach(operation -> {
            if (operation.getValue().at("/tags/0").asString("").endsWith("-controller") || operation.getValue().at("/tags").isEmpty()) {
                ungrouped.add(operation.getKey() + " " + path.getKey());
            }
        }));
        assertThat(docs.at("/paths")).hasSizeGreaterThan(150);
        assertThat(ungrouped).isEmpty();
        journey.visitor().page("/swagger-ui/index.html").expect(200);
    }

    @Test
    void secretsAreNoPartOfAnyAnswer() {
        List<String> found = new ArrayList<>();
        journey.visitor().page("/v3/api-docs").expect(200).at("/components/schemas").properties().stream().filter(schema -> schema.getKey().endsWith("View"))
                .forEach(schema -> schema.getValue().path("properties").propertyNames().stream().filter(name -> name.matches("(?i).*(password|hash|secret|storageKey).*")).forEach(name -> found.add(schema.getKey() + "." + name)));
        assertThat(found).isEmpty();
    }
}
