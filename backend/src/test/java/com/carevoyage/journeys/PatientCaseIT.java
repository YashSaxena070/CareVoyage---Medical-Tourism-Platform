package com.carevoyage.journeys;

import com.carevoyage.patient.service.JourneyService;
import com.carevoyage.support.Api;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.Person;
import com.carevoyage.support.Story;
import com.carevoyage.support.TestFiles;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** The case of a patient: number, stages, history, who may move it, and the check of each document. */
class PatientCaseIT extends ApiTest {
    @Autowired
    private TransactionTemplate transactions;

    private String stage(Api patient) {
        return patient.get("/patient/journey").ok().text("/currentStage");
    }

    private static Map<String, Object> move(String stage, String status, String reason) {
        return json("stage", stage, "status", status, "reason", reason);
    }

    @Test
    void theCaseFollowsTheWorkOfEveryoneInvolved() {
        Story story = journey.story("Case From Start To End");
        Api patient = story.api();
        Api.Reply first = patient.get("/patient/journey").ok();
        assertThat(first.text("/caseId")).matches("MED-20\\d\\d-\\d{5}");
        assertThat(first.text("/currentStage")).isEqualTo("IDENTITY_VERIFICATION");
        assertThat(first.each("/stages", "/stage")).hasSize(16);

        story.submitted();
        assertThat(stage(patient)).as("an inquiry does not finish the identity check").isEqualTo("IDENTITY_VERIFICATION");
        story.verified();
        assertThat(stage(patient)).isEqualTo("DOCUMENT_REVIEW");
        story.forwarded();
        assertThat(stage(patient)).isEqualTo("HOSPITAL_REFERRAL");
        story.scheduled();
        assertThat(stage(patient)).isEqualTo("DOCTOR_CONSULTATION");
        story.assessed(false);
        assertThat(stage(patient)).isEqualTo("TREATMENT_QUOTATION");
        story.quoted();
        assertThat(stage(patient)).isEqualTo("QUOTATION_APPROVAL");
        story.chosen();
        assertThat(stage(patient)).isEqualTo("PAYMENT");
        Api coordinator = story.coordinator();
        UUID invoice = jdbc.sql("SELECT id FROM invoices WHERE patient_id = :id").param("id", story.patientId()).query(UUID.class).single();
        Api.Reply issued = coordinator.post("/agency/invoices/" + invoice + "/issue").ok();
        coordinator.post("/agency/invoices/" + invoice + "/record-payment", json("amountInr", issued.number("/outstandingInr"), "method", "Bank transfer", "receivedOn", LocalDate.now().toString())).expect(200, 201);
        assertThat(stage(patient)).isEqualTo("TRAVEL_PLANNING");

        coordinator.put("/agency/patients/" + story.patientId() + "/itinerary", json("arrivalDate", LocalDate.now().plusDays(20).toString(), "departureDate", LocalDate.now().plusDays(40).toString(),
                "destinationCity", "Kochi", "companions", 1, "status", "ARRIVED")).ok();
        assertThat(stage(patient)).isEqualTo("ARRIVAL");
        assertThat(patient.get("/patient/journey").ok().text("/expectedDepartureDate")).isEqualTo(LocalDate.now().plusDays(40).toString());

        String hospitalCase = "/hospital/inquiries/" + story.caseId();
        story.desk().post(hospitalCase + "/admit").ok();
        assertThat(stage(patient)).isEqualTo("HOSPITAL_ADMISSION");
        assertThat(story.desk().post(hospitalCase + "/start-treatment").ok().text("/treatmentStartedAt")).isNotBlank();
        story.desk().post(hospitalCase + "/start-treatment").refused(409, "TREATMENT_STARTED");
        assertThat(stage(patient)).isEqualTo("TREATMENT");
        story.desk().upload(hospitalCase + "/documents?type=DISCHARGE_SUMMARY", "discharge.pdf", TestFiles.pdf()).expect(200, 201);
        story.desk().post(hospitalCase + "/discharge").ok();
        assertThat(stage(patient)).isEqualTo("DISCHARGE");

        String journeyPath = "/agency/patients/" + story.patientId() + "/journey";
        coordinator.put(journeyPath, move("COMPLETED", "IN_PROGRESS", "Back home")).refused(400, "STATUS_MISMATCH");
        Api.Reply done = coordinator.put(journeyPath, move("COMPLETED", "COMPLETED", "The patient is back home and well.")).ok();
        assertThat(done.text("/journey/completionDate")).isNotBlank();
        assertThat(patient.get("/patient/journey").ok().each("/stages", "/state")).containsOnly("DONE");

        List<String> reached = done.each("/history", "/newStage");
        assertThat(reached).as("every change has an entry, the newest first").containsExactly("COMPLETED", "DISCHARGE", "TREATMENT", "HOSPITAL_ADMISSION", "ARRIVAL", "TRAVEL_PLANNING", "PAYMENT",
                "QUOTATION_APPROVAL", "TREATMENT_QUOTATION", "DOCTOR_CONSULTATION", "HOSPITAL_REFERRAL", "DOCUMENT_REVIEW", "IDENTITY_VERIFICATION", "REGISTRATION");
        JsonNode admitted = done.find("/history", "/newStage", "HOSPITAL_ADMISSION");
        assertThat(admitted.path("previousStage").asString()).isEqualTo("ARRIVAL");
        assertThat(admitted.path("updatedBy").asString()).isNotBlank();
        assertThat(done.find("/history", "/newStage", "TRAVEL_PLANNING").path("updatedBy").isNull()).as("the platform moved the case after the payment").isTrue();
        assertThat(patient.get("/patient/journey").ok().raw()).as("reasons are for staff").doesNotContain("back home and well");

        // The next treatment opens the same case again
        UUID second = patient.post("/patient/inquiries", Map.of("treatmentSlug", "total-knee-replacement", "medicalHistory", Story.HISTORY, "preferredLanguage", "en", "documentIds", List.of())).expect(201).id("/summary/id");
        Api.Reply again = patient.get("/patient/journey").ok();
        assertThat(again.text("/caseId")).isEqualTo(first.text("/caseId"));
        assertThat(again.text("/currentStage")).isEqualTo("DOCUMENT_REVIEW");
        assertThat(again.text("/status")).isEqualTo("IN_PROGRESS");
        coordinator.put(journeyPath, move("DOCUMENT_REVIEW", "CANCELLED", "No longer wanted")).refused(409, "INQUIRIES_OPEN");
        patient.post("/patient/inquiries/" + second + "/cancel", Map.of("reason", "Not needed any more")).expect(200, 204);
        assertThat(coordinator.put(journeyPath, move("DOCUMENT_REVIEW", "CANCELLED", "No longer wanted")).ok().text("/journey/status")).isEqualTo("CANCELLED");
    }

    @Test
    void theAgencyNeverMovesClinicalStepsAndPatientsMoveNothing() {
        Story story = journey.story("Who May Move What").forwarded();
        String path = "/agency/patients/" + story.patientId() + "/journey";
        Api coordinator = story.coordinator();
        assertThat(coordinator.get(path).ok().body().path("allowedStages").toString())
                .contains("DOCUMENT_REVIEW").doesNotContain("DOCTOR_CONSULTATION", "TREATMENT", "HOSPITAL_ADMISSION", "DISCHARGE", "TRAVEL_PLANNING");
        for (String stage : List.of("DOCTOR_CONSULTATION", "HOSPITAL_ADMISSION", "TREATMENT", "DISCHARGE", "TRAVEL_PLANNING", "COMPLETED")) {
            coordinator.put(path, move(stage, stage.equals("COMPLETED") ? "COMPLETED" : "IN_PROGRESS", "A shortcut")).refused(409, "STAGE_NOT_ALLOWED");
        }
        coordinator.put(path, json("stage", "DOCUMENT_REVIEW", "status", "IN_PROGRESS")).refused(400, "VALIDATION_FAILED");
        int mails = journey.mails(story.patient().email()).size();
        Api.Reply paused = coordinator.put(path, json("stage", "DOCUMENT_REVIEW", "status", "ON_HOLD", "expectedArrivalDate", LocalDate.now().plusDays(60).toString(), "reason", "Waiting for a second opinion")).ok();
        assertThat(paused.text("/journey/status")).isEqualTo("ON_HOLD");
        assertThat(paused.text("/history/0/reason")).isEqualTo("Waiting for a second opinion");
        assertThat(count("SELECT count(*) FROM audit_logs WHERE action = 'JOURNEY_UPDATED' AND patient_id = ?", story.patientId())).isOne();
        assertThat(count("SELECT count(*) FROM notifications n JOIN patient_profiles p ON p.user_id = n.user_id WHERE p.id = ? AND n.notification_type = 'JOURNEY_STAGE_UPDATED'", story.patientId())).isEqualTo(2);
        assertThat(mails).isNotNegative();

        story.api().put(path, move("PAYMENT", "IN_PROGRESS", "I decide")).refused(403, "ACCESS_DENIED");
        story.otherCoordinator().get(path).refused(403, "ACCESS_DENIED");
        story.otherCoordinator().put(path, move("PAYMENT", "IN_PROGRESS", "Not mine")).refused(403, "ACCESS_DENIED");
        story.desk().put(path, move("PAYMENT", "IN_PROGRESS", "Not mine")).refused(403, "ACCESS_DENIED");
        story.coordinator().post("/hospital/inquiries/" + story.caseId() + "/start-treatment").refused(403, "ACCESS_DENIED");
    }

    @Test
    void aSlowStepIsMarkedForTheCoordinator() {
        Story story = journey.story("Waits For Weeks").forwarded();
        jdbc.sql("UPDATE patient_journeys SET stage_since = now() - interval '6 days' WHERE patient_id = :id").param("id", story.patientId()).update();
        assertThat(story.coordinator().get("/agency/patients/" + story.patientId()).ok().body().at("/summary/stageLate").asBoolean()).isTrue();
        assertThat(story.coordinator().get("/agency/dashboard").ok().raw()).contains("takes longer than planned");
        Api admin = journey.staff("admin");
        admin.put("/admin/settings/journey.days.hospital_referral", Map.of("value", "20")).ok();
        assertThat(story.coordinator().get("/agency/patients/" + story.patientId()).ok().body().at("/summary/stageLate").asBoolean()).isFalse();
        admin.put("/admin/settings/journey.days.hospital_referral", Map.of("value", "5")).ok();
        assertThat(story.coordinator().get("/agency/patients?q=" + story.api().get("/patient/journey").ok().text("/caseId")).ok().each("/items", "/fullName")).containsExactly("Waits For Weeks");
    }

    /** The settings hold words and numbers. Reading them must work with every plan the database may choose, also for much larger tables. */
    @Test
    void lateStepsAreFoundWithAnyPlanOfTheDatabase() {
        transactions.executeWithoutResult(tx -> {
            jdbc.sql("SET LOCAL enable_nestloop = off").update();
            assertThat(jdbc.sql("SELECT count(*) FROM patient_journeys j WHERE " + JourneyService.LATE).query(Long.class).single()).isNotNegative();
        });
    }

    @Test
    void everyDocumentIsCheckedBeforeAHospitalSeesIt() {
        Story story = journey.story("Papers To Check").verified();
        Api patient = story.api();
        Api coordinator = story.coordinator();
        assertThat(patient.get("/patient/documents?category=IDENTITY").ok().text("/0/reviewStatus")).as("the identity check decides about the passport").isEqualTo("APPROVED");
        String review = "/agency/documents/" + story.reportId() + "/review";
        UUID hospital = journey.hospital(Story.HOSPITAL);
        coordinator.post("/agency/inquiries/" + story.inquiryId() + "/propose-hospitals", Map.of("hospitalIds", List.of(hospital), "message", "A good match.")).ok();
        patient.post("/patient/inquiries/" + story.inquiryId() + "/consent", Map.of("hospitalIds", List.of(hospital))).ok();
        coordinator.post("/agency/inquiries/" + story.inquiryId() + "/forward").refused(409, "DOCUMENTS_NOT_REVIEWED");

        coordinator.post(review, Map.of("status", "REJECTED")).refused(400, "REASON_REQUIRED");
        coordinator.post("/agency/documents/" + story.passportId() + "/review", Map.of("status", "APPROVED")).refused(409, "IDENTITY_REVIEW");
        story.otherCoordinator().post(review, Map.of("status", "APPROVED")).refused(404, "NOT_FOUND");
        patient.post(review, Map.of("status", "APPROVED")).refused(403, "ACCESS_DENIED");
        coordinator.post(review, Map.of("status", "REJECTED", "reason", "Page two is missing.")).ok();
        assertThat(patient.get("/patient/dashboard").ok().each("/nextActions", "/code")).contains("REPLACE_DOCUMENT");
        assertThat(journey.mails(story.patient().email()).stream().map(m -> m.body()).filter(t -> t.contains("We could not accept one")).findFirst().orElseThrow()).doesNotContain("Page two", "knee");

        UUID better = patient.upload("/patient/documents/" + story.reportId() + "/replacement", "knee report complete.pdf", TestFiles.pdf()).expect(201).id("/id");
        patient.upload("/patient/documents/" + story.reportId() + "/replacement", "again.pdf", TestFiles.pdf()).refused(409, "NOT_REPLACEABLE");
        assertThat(patient.get("/patient/dashboard").ok().each("/nextActions", "/code")).doesNotContain("REPLACE_DOCUMENT");
        coordinator.post("/agency/documents/" + better + "/review", Map.of("status", "APPROVED")).ok();
        UUID caseId = UUID.fromString(coordinator.post("/agency/inquiries/" + story.inquiryId() + "/forward").ok().find("/cases", "/hospitalId", hospital).path("id").asString());

        Api desk = journey.staff("desk." + Story.HOSPITAL);
        assertThat(desk.get("/hospital/inquiries/" + caseId).ok().each("/documents", "/id")).as("only the approved version").containsExactly(better.toString());
        desk.get("/documents/" + better + "/download-url").ok();
        desk.get("/documents/" + story.reportId() + "/download-url").refused(403, "ACCESS_DENIED");

        // A receipt is private business between the patient and the agency
        UUID receipt = patient.upload("/patient/documents?type=PAYMENT_RECEIPT", "receipt.pdf", TestFiles.pdf()).expect(201).id("/id");
        patient.post("/patient/inquiries/" + story.inquiryId() + "/documents", Map.of("documentIds", List.of(receipt))).refused(400, "INVALID_DOCUMENT");
        assertThat(coordinator.get("/agency/dashboard").ok().raw()).contains("Check new documents");
    }

    @Test
    void theHistoryDisappearsWithThePatient() {
        Story story = journey.story("Forget My Case").verified();
        Person person = story.patient();
        assertThat(person.api().get("/patient/data-export").ok().raw()).contains("MED-", "journeyHistory");
        jdbc.sql("UPDATE journey_history SET update_reason = 'Private words' WHERE journey_id = (SELECT id FROM patient_journeys WHERE patient_id = :id)").param("id", person.patientId()).update();
        UUID request = person.api().post("/patient/deletion-request", Map.of("note", "Please")).expect(200, 201).id("/id");
        journey.staff("admin").post("/admin/data-requests/" + request + "/decide", Map.of("completed", true, "note", "Done")).ok();
        assertThat(count("SELECT count(*) FROM journey_history h JOIN patient_journeys j ON j.id = h.journey_id WHERE j.patient_id = ? AND h.update_reason <> 'Erased'", person.patientId())).isZero();
        assertThat(text("SELECT journey_status FROM patient_journeys WHERE patient_id = ?", person.patientId())).isEqualTo("CANCELLED");
    }
}
