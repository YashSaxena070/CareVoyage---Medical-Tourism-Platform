package com.carevoyage.journeys;

import com.carevoyage.support.Api;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.Journey;
import com.carevoyage.support.Person;
import com.carevoyage.support.Story;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** Export and erasure of personal data. */
class DataRightsIT extends ApiTest {
    private String request(Story story) {
        return journey.staff("admin").get("/admin/data-requests").expect(200).find("", "/patientId", story.patientId()).path("id").asString();
    }

    @Test
    void patientsCanTakeTheirDataWithThem() {
        Story story = journey.story("Portable Data").quoted();
        Api.Reply export = story.api().get("/patient/data-export").expect(200);
        assertThat(export.text("/profile/email")).isEqualTo(story.patient().email());
        assertThat(export.raw()).contains(Story.HISTORY, "knee report.pdf", story.quotationReference(), "MEDICAL_DATA_SHARING");
        assertThat(count("SELECT count(*) FROM audit_logs WHERE patient_id = ? AND action = 'DATA_EXPORTED'", story.patientId())).isOne();
    }

    @Test
    void deletionWaitsForOpenInvoicesAndThenErasesThePerson() {
        Story story = journey.story("Erased Person").accepted();
        Api admin = journey.staff("admin");
        String email = story.patient().email();
        String userId = text("SELECT user_id::text FROM patient_profiles WHERE id = ?", story.patientId());
        String agency = "/agency/patients/" + story.patientId();
        story.api().post("/patient/messages", Map.of("body", "My secret question.")).expect(201);
        story.coordinator().post(agency + "/notes", Map.of("body", "Internal words about the patient")).expect(201);
        journey.visitor().post("/public/leads", json("type", "CONTACT", "fullName", "Erased Person", "email", email, "message", "A question before the registration.", "preferredLanguage", "en", "privacyAccepted", true)).ok();
        String invoice = story.coordinator().post("/agency/invoices", json("patientId", story.patientId(), "type", "AGENCY_SERVICE", "dueDate", LocalDate.now().plusDays(10), "items", List.of(Map.of("description", "Service", "quantity", 1, "unitAmountInr", 1000)))).expect(201).text("/id");
        story.coordinator().post("/agency/invoices/" + invoice + "/issue").ok();

        story.api().post("/patient/deletion-request", json("note", "Please delete everything.")).ok();
        story.api().post("/patient/deletion-request", json("note", "Again")).refused(409, "REQUEST_OPEN");
        String decide = "/admin/data-requests/" + request(story) + "/decide";
        story.coordinator().get("/admin/data-requests").expect(403);
        admin.post(decide, Map.of("completed", true, "note", "ok")).refused(409, "DELETION_BLOCKED");
        story.coordinator().post("/agency/invoices/" + invoice + "/void", Map.of("note", "The patient leaves")).ok();
        admin.post(decide, Map.of("completed", true, "note", "")).expect(400);
        assertThat(admin.post(decide, Map.of("completed", true, "note", "Checked with the hospital")).ok().text("/status")).isEqualTo("COMPLETED");
        admin.post(decide, Map.of("completed", false, "note", "x")).refused(409, "ALREADY_HANDLED");

        story.api().get("/patient/profile").expect(401);
        journey.visitor().post("/auth/login", Map.of("email", email, "password", Journey.PASSWORD)).expect(401);
        assertThat(text("SELECT email FROM users WHERE id = ?::uuid", userId)).startsWith("erased-");
        assertThat(count("SELECT count(*) FROM users WHERE id = ?::uuid AND (phone IS NOT NULL OR status <> 'CLOSED')", userId)).isZero();
        assertThat(text("SELECT date_of_birth::text FROM patient_profiles WHERE id = ?", story.patientId())).as("only the year stays for the statistics").isEqualTo("1961-01-01");
        assertThat(count("SELECT count(*) FROM medical_documents WHERE patient_id = ? AND (deleted_at IS NULL OR original_filename <> 'erased')", story.patientId())).isZero();
        assertThat(count("SELECT count(*) FROM patient_consents WHERE patient_id = ? AND revoked_at IS NULL", story.patientId())).isZero();
        assertThat(count("SELECT (SELECT count(*) FROM internal_notes n FULL JOIN patient_contacts c ON false WHERE ? IN (n.patient_id, c.patient_id)) + (SELECT count(*) FROM leads WHERE email = ?) + (SELECT count(*) FROM refresh_tokens WHERE user_id = ?::uuid)", story.patientId(), email, userId)).isZero();
        assertThat(text("SELECT status FROM treatment_inquiries WHERE id = ?", story.inquiryId())).isEqualTo("CLOSED");
        assertThat(admin.get("/agency/inquiries/" + story.inquiryId()).expect(200).raw()).doesNotContain(Story.HISTORY);
        assertThat(admin.get(agency + "/messages").expect(200).raw()).doesNotContain("secret");
        assertThat(story.desk().get("/hospital/inquiries/" + story.caseId()).raw()).doesNotContain(Story.HISTORY, "knee report");
        story.coordinator().get(agency).expect(403);
        assertThat(journey.mails(email).getFirst().title()).isEqualTo("Your account is closed");
        journey.visitor().post("/auth/register", journey.registration(email)).expect(202);
    }

    @Test
    void aDeclinedRequestExplainsWhyInThePatientsLanguage() {
        Person person = journey.patient("Bleibt Hier", "DE", "de");
        person.api().post("/patient/deletion-request", json("note", null)).ok();
        journey.staff("admin").post("/admin/data-requests/" + request(journey.story(person)) + "/decide", Map.of("completed", false, "note", "Your refund is on its way.")).ok();
        assertThat(person.api().get("/patient/data-requests").text("/0/note")).isEqualTo("Your refund is on its way.");
        assertThat(journey.mails(person.email()).getFirst().title()).isEqualTo("Zu Ihrer Bitte um Löschung");
        person.api().get("/patient/profile").expect(200);
    }
}
