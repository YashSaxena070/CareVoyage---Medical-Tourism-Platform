package com.carevoyage.journeys;

import com.carevoyage.support.Api;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.Story;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** Daily work of the agency: urgent problems, calls and dates that change. */
class CoordinationIT extends ApiTest {
    @Test
    void urgentProblemsReachTheAdministrators() {
        Story story = journey.story("Lost Luggage").verified();
        Api admin = journey.staff("admin");
        String title = "Suitcase with medicine is missing " + story.patientId().toString().substring(24);
        String task = story.coordinator().post("/agency/tasks", json("patientId", story.patientId(), "type", "TRAVEL", "title", title, "priority", "NORMAL")).expect(201).text("/id");
        String escalate = "/agency/tasks/" + task + "/escalate";
        story.otherCoordinator().post(escalate, Map.of("reason", "Not my patient")).expect(404);
        story.api().post(escalate, Map.of("reason", "I am the patient")).expect(403);
        story.coordinator().post(escalate, Map.of("reason", " ")).expect(400);

        Api.Reply urgent = story.coordinator().post(escalate, Map.of("reason", "The airline does not answer and the medicine is needed tonight.")).expect(200);
        assertThat(urgent.text("/priority")).isEqualTo("URGENT");
        assertThat(urgent.at("/escalatedAt").isNull()).isFalse();
        story.coordinator().post(escalate, Map.of("reason", "Again")).refused(409, "ALREADY_ESCALATED");
        assertThat(admin.get("/notifications?size=50").expect(200).each("/page/items", "/title")).contains("Urgent: " + title);
        JsonNode item = admin.get("/agency/dashboard").expect(200).find("/items", "/title", title);
        assertThat(item.path("urgent").asBoolean()).isTrue();
        assertThat(item.path("detail").asString()).contains("medicine is needed tonight");
        assertThat(admin.get("/agency/tasks?open=true&size=1").expect(200).text("/items/0/priority")).as("urgent work comes first").isEqualTo("URGENT");

        admin.put("/agency/tasks/" + task + "/status", Map.of("status", "DONE")).ok();
        assertThat(admin.get("/agency/dashboard").expect(200).each("/items", "/title")).doesNotContain(title);
        story.coordinator().post(escalate, Map.of("reason", "Too late")).expect(409);
    }

    @Test
    void callsOutsideThePlatformAreNotedAndEncrypted() {
        Story story = journey.story("Phone Person").verified();
        String path = "/agency/patients/" + story.patientId() + "/communications";
        String said = "Asked whether the sister may travel along.";
        JsonNode call = story.coordinator().post(path, json("channel", "PHONE", "fromPatient", true, "summary", said)).expect(201).find("", "/detail", said);
        assertThat(call.path("kind").asString()).isEqualTo("PHONE");
        assertThat(call.path("status").asString()).isEqualTo("FROM_PATIENT");
        assertThat(text("SELECT summary FROM patient_contacts WHERE patient_id = ?", story.patientId())).startsWith("v1:");
        story.coordinator().post(path, json("channel", "PHONE", "summary", said, "contactedAt", Instant.now().plusSeconds(3600))).expect(400);
        story.coordinator().post(path, json("channel", "PIGEON", "summary", said)).expect(400);
        story.otherCoordinator().get(path).refused(403, "ACCESS_DENIED");
        journey.staff("desk.harbourline").get(path).expect(403);
        story.api().get(path).expect(403);
    }

    @Test
    void theHospitalChangesHowLongAQuotationIsValid() {
        Story story = journey.story("Slow Decision").quoted();
        String quotation = story.api().get("/patient/quotations").expect(200).text("/items/0/id");
        String path = "/hospital/quotations/" + quotation + "/validity";
        LocalDate later = LocalDate.now().plusDays(90);
        story.coordinator().put(path, Map.of("validUntil", later)).expect(403);
        journey.staff("desk.harbourline").put(path, Map.of("validUntil", later)).expect(404);
        story.desk().put(path, Map.of("validUntil", LocalDate.now())).expect(400);
        story.desk().put(path, Map.of("validUntil", LocalDate.now().plusDays(181))).refused(400, "INVALID_DATE");
        Api.Reply changed = story.desk().put(path, Map.of("validUntil", later)).expect(200);
        assertThat(changed.text("/validUntil")).isEqualTo(later.toString());
        assertThat(story.api().get("/patient/quotations").text("/items/0/validUntil")).isEqualTo(later.toString());
        assertThat(story.api().get("/notifications?size=50").each("/page/items", "/type")).contains("QUOTATION_VALIDITY_CHANGED");

        story.api().post("/patient/quotations/" + quotation + "/accept").ok();
        story.desk().put(path, Map.of("validUntil", later.plusDays(1))).refused(409, "INVALID_STATUS");
    }
}
