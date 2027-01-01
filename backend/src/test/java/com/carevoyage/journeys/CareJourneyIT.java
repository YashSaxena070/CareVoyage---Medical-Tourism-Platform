package com.carevoyage.journeys;

import com.carevoyage.support.Api;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.Journey;
import com.carevoyage.support.Person;
import com.carevoyage.support.Story;
import com.carevoyage.support.TestFiles;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.StreamSupport;

import static org.assertj.core.api.Assertions.assertThat;

/** The way of a patient through the platform. Each test starts at the step whose rules it checks. */
class CareJourneyIT extends ApiTest {
    @Test
    void theIdentityCheckCanAskForBetterDocuments() {
        Story story = journey.story("Blurry Passport").submitted();
        String review = "/agency/verifications/" + story.verificationId();
        story.coordinator().post(review + "/approve").expect(409);
        story.coordinator().post(review + "/start").ok();
        story.coordinator().post(review + "/request-resubmission", Map.of("instructions", "The photo page is cut off.", "missingDocuments", List.of("Full photo page"))).ok();
        Api.Reply seen = story.api().get("/patient/verification").expect(200);
        assertThat(seen.text("/status")).isEqualTo("RESUBMISSION_REQUIRED");
        assertThat(seen.text("/resubmissionInstructions")).isEqualTo("The photo page is cut off.");
        assertThat(seen.each("/missingDocuments", "")).containsExactly("Full photo page");
        assertThat(journey.mails(story.patient().email()).getFirst().link()).isEqualTo("/patient/verification");

        story.api().upload("/patient/documents?type=PASSPORT", "passport full.png", TestFiles.png()).expect(201);
        story.api().post("/patient/verification/submit").ok();
        assertThat(story.verified().api().get("/patient/verification").text("/status")).isEqualTo("VERIFIED");
    }

    @Test
    void aRejectionNeedsAReasonAndTellsThePatient() {
        Story story = journey.story("Wrong Person").submitted();
        String review = "/agency/verifications/" + story.verificationId();
        story.coordinator().post(review + "/start").ok();
        story.coordinator().post(review + "/reject", json("reason", " ")).expect(400);
        story.coordinator().post(review + "/reject", json("reason", "The name on the passport is different.")).ok();
        assertThat(story.api().get("/patient/verification").text("/status")).isEqualTo("REJECTED");
        assertThat(count("SELECT count(*) FROM audit_logs WHERE patient_id = ? AND action LIKE 'VERIFICATION%'", story.patientId())).isGreaterThanOrEqualTo(2);
    }

    @Test
    void anInquiryNeedsAHistoryAndNeverCarriesAPassport() {
        Person person = journey.patient("Short Story");
        UUID passport = person.api().upload("/patient/documents?type=PASSPORT", "passport.png", TestFiles.png()).expect(201).id("/id");
        Map<String, Object> inquiry = json("treatmentSlug", "total-knee-replacement", "medicalHistory", "too short", "preferredLanguage", "en", "documentIds", List.of());
        person.api().post("/patient/inquiries", inquiry).refused(400, "VALIDATION_FAILED");
        inquiry.put("medicalHistory", Story.HISTORY);
        inquiry.put("documentIds", List.of(passport));
        person.api().post("/patient/inquiries", inquiry).expect(400);
        assertThat(count("SELECT count(*) FROM treatment_inquiries WHERE patient_id = ?", person.patientId())).isZero();
    }

    @Test
    void theMedicalHistoryIsStoredEncrypted() {
        Story story = journey.story("Private History").submitted();
        assertThat(text("SELECT medical_history FROM treatment_inquiries WHERE id = ?", story.inquiryId())).startsWith("v1:").doesNotContain("knee");
    }

    @Test
    void aCoordinatorWhoSpeaksTheLanguageIsAssignedAutomatically() {
        assertThat(journey.story(journey.patient("Claire Test", "FR", "fr")).submitted().coordinatorMailbox()).isEqualTo("coordinator.french");
        Story arabic = journey.story(journey.patient("Layla Test", "SA", "ar")).submitted();
        assertThat(arabic.coordinatorMailbox()).isEqualTo("coordinator.arabic");
        assertThat(arabic.api().get("/patient/coordinator").expect(200).text("/fullName")).isNotBlank();
    }

    @Test
    void recordsStayWithTheAgencyUntilIdentityAndConsentAreClear() {
        Story story = journey.story("Careful Sharing").submitted();
        UUID first = journey.hospital("palmgrove");
        UUID second = journey.hospital("samavani");
        String inquiry = "/agency/inquiries/" + story.inquiryId();
        story.coordinator().post(inquiry + "/propose-hospitals", Map.of("hospitalIds", List.of(first, second), "message", "Both teams have strong knee programmes.")).ok();
        story.coordinator().post(inquiry + "/forward").refused(409, "IDENTITY_NOT_VERIFIED");
        story.verified().coordinator().post(inquiry + "/forward").refused(409, "CONSENT_MISSING");
        story.coordinator().post("/patient/inquiries/" + story.inquiryId() + "/consent", Map.of("hospitalIds", List.of(first))).expect(403);
        journey.staff("desk.palmgrove").get("/documents/" + story.reportId() + "/download-url").expect(403, 404);

        story.api().post("/patient/inquiries/" + story.inquiryId() + "/consent", Map.of("hospitalIds", List.of(first))).ok();
        story.coordinator().post("/agency/documents/" + story.reportId() + "/review", Map.of("status", "APPROVED")).ok();
        Api.Reply sent = story.coordinator().post(inquiry + "/forward").ok();
        assertThat(sent.find("/cases", "/hospitalId", first).path("status").asString()).isEqualTo("FORWARDED");
        assertThat(sent.find("/cases", "/hospitalId", second).path("status").asString()).as("no consent, no records").isEqualTo("WITHDRAWN");
        journey.staff("desk.samavani").get("/documents/" + story.reportId() + "/download-url").expect(403, 404);
    }

    @Test
    void theHospitalSeesTheSharedCaseAndNothingElse() {
        Story story = journey.story("Shared Case").forwarded();
        String file = "/documents/" + story.reportId() + "/download-url";
        Api.Reply shared = story.desk().get("/hospital/inquiries/" + story.caseId()).expect(200);
        assertThat(shared.text("/medicalHistory")).isEqualTo(Story.HISTORY);
        assertThat(shared.at("/documents")).hasSize(1);
        assertThat(shared.raw()).as("contact details stay with the agency").doesNotContain(story.patient().email(), "+44 7700");
        story.desk().get(file).expect(200);
        story.desk().get("/documents/" + story.passportId() + "/download-url").expect(403);
        story.doctor().get("/doctor/cases/" + story.caseId()).expect(404);
        story.doctor().get(file).expect(403, 404);
        story.desk().post("/hospital/inquiries/" + story.caseId() + "/accept", Map.of("doctorId", journey.doctor("venkataraman"))).expect(400);

        story.accepted();
        story.doctor().get("/doctor/cases/" + story.caseId()).expect(200);
        story.doctor().get(file).expect(200);
        journey.staff("dr.puthenveetil").get("/doctor/cases/" + story.caseId()).expect(404);
    }

    @Test
    void timesAreOfferedOnceAndTheRoomOpensShortlyBeforeTheStart() {
        Story story = journey.story("Video Call").accepted();
        List<UUID> slots = story.freeSlots(90);
        assertThat(slots).hasSize(3);
        Instant start = jdbc.sql("SELECT starts_at FROM consultation_slots WHERE id = ?").param(slots.getFirst()).query(OffsetDateTime.class).single().toInstant();
        story.doctor().post("/doctor/slots", Map.of("from", start.plusSeconds(600), "until", start.plusSeconds(2400))).refused(409, "SLOT_OVERLAP");
        UUID consultation = story.doctor().post("/doctor/cases/" + story.caseId() + "/propose-consultation", json("slotIds", slots.subList(0, 2), "language", "en",
                "interpreterRequired", false, "noteToPatient", "Please have your X-rays ready.")).expect(201).id("/id");

        Story other = journey.story("Second Patient").accepted();
        other.doctor().post("/doctor/cases/" + other.caseId() + "/propose-consultation", Map.of("slotIds", List.of(slots.getFirst()), "language", "en", "interpreterRequired", false)).refused(409, "SLOT_UNAVAILABLE");
        other.api().post("/patient/consultations/" + consultation + "/select-slot", Map.of("slotId", slots.getFirst())).expect(404);

        Api.Reply booked = story.api().post("/patient/consultations/" + consultation + "/select-slot", Map.of("slotId", slots.get(1))).expect(200);
        assertThat(booked.text("/status")).isEqualTo("SCHEDULED");
        assertThat(jdbc.sql("SELECT status FROM consultation_slots WHERE id = ANY (?) ORDER BY starts_at").param(slots.toArray(UUID[]::new)).query(String.class).list())
                .as("the time that was not chosen is free again").containsExactly("AVAILABLE", "BOOKED", "AVAILABLE");

        String join = "/consultations/" + consultation + "/join";
        story.api().post(join).refused(409, "TOO_EARLY");
        jdbc.sql("UPDATE consultations SET scheduled_start = now() + interval '5 minutes', scheduled_end = now() + interval '35 minutes' WHERE id = ?").param(consultation).update();
        story.coordinator().post(join).expect(403);
        other.api().post(join).expect(403, 404);
        assertThat(story.api().post(join).expect(200).text("/url")).contains("/carevoyage-");
        story.doctor().post(join).expect(200);
        assertThat(text("SELECT meeting_url FROM consultations WHERE id = ?", consultation)).as("the link is stored encrypted").startsWith("v1:");
    }

    @Test
    void aHospitalCannotSeeAnotherHospitalsDoctorCalendar() {
        Story story = journey.story("Private Calendar").accepted();
        List<UUID> mine = story.freeSlots(60);
        String path = "/hospital/doctors/" + journey.doctor(Story.DOCTOR) + "/slots?to=" + Instant.now().plus(Duration.ofDays(200));
        assertThat(story.desk().get(path).expect(200).each("", "/id"))
                .as("the hospital sees its own doctor's calendar").containsAll(mine.stream().map(UUID::toString).toList());
        journey.staff("desk.samavani").get(path).expect(404);
    }

    @Test
    void aBookedTimeCanMoveAndTheOldRoomStaysEmpty() {
        Story story = journey.story("New Time").scheduled();
        Story other = journey.story("Other Time").accepted();
        String move = "/doctor/consultations/" + story.consultationId() + "/reschedule";
        String room = text("SELECT meeting_url FROM consultations WHERE id = ?", story.consultationId());
        jdbc.sql("UPDATE consultations SET reminder_day_sent_at = now(), reminder_hour_sent_at = now() WHERE id = ?").param(story.consultationId()).update();
        UUID next = story.freeSlots(30).getFirst();
        Map<String, Object> request = Map.of("slotId", next, "reason", "Emergency operation in the morning");

        story.api().post(move, request).expect(403);
        story.coordinator().post(move, request).expect(403);
        journey.staff("desk.harbourline").post("/hospital/consultations/" + story.consultationId() + "/reschedule", request).expect(404);
        story.doctor().post(move, Map.of("slotId", next, "reason", " ")).expect(400);
        Api.Reply moved = story.doctor().post(move, request).ok();
        assertThat(moved.text("/status")).isEqualTo("SCHEDULED");
        assertThat(count("SELECT count(*) FROM consultation_slots WHERE consultation_id = ? AND status = 'BOOKED'", story.consultationId())).isEqualTo(1);
        assertThat(text("SELECT status FROM consultation_slots WHERE id = ?", next)).isEqualTo("BOOKED");
        assertThat(text("SELECT meeting_url FROM consultations WHERE id = ?", story.consultationId())).isNotEqualTo(room);
        assertThat(count("SELECT count(*) FROM consultations WHERE id = ? AND reminder_day_sent_at IS NULL AND reminder_hour_sent_at IS NULL", story.consultationId())).as("the reminders start again").isEqualTo(1);
        story.doctor().post(move, request).refused(409, "SLOT_UNAVAILABLE");
        other.doctor().post("/doctor/cases/" + other.caseId() + "/propose-consultation", Map.of("slotIds", List.of(next), "language", "en", "interpreterRequired", false)).refused(409, "SLOT_UNAVAILABLE");
        assertThat(journey.mails(story.patient().email()).getFirst().title()).contains("has a new time");
        assertThat(journey.mails(story.patient().email()).getFirst().body()).as("the reason stays on the platform").doesNotContain("Emergency");

        // The patient cannot come at the new time either
        assertThat(story.api().post("/patient/consultations/" + story.consultationId() + "/other-times", Map.of("reason", "I am on a plane that day")).ok().text("/status")).isEqualTo("CANCELLED");
        assertThat(text("SELECT status FROM consultation_slots WHERE id = ?", next)).as("somebody else can have it").isEqualTo("AVAILABLE");
        assertThat(story.desk().get("/hospital/inquiries/" + story.caseId()).expect(200).text("/summary/status")).isEqualTo("ACCEPTED");
        story.doctor().post(move, request).refused(409, "INVALID_STATUS");
    }

    @Test
    void onlyTheTreatingDoctorAssessesAndTheAgencyDoesNotReadTheClinicalText() {
        Story story = journey.story("Clinical Text").due();
        String consultation = "/doctor/consultations/" + story.consultationId();
        journey.staff("dr.puthenveetil").post(consultation + "/start").expect(404);
        story.desk().post(consultation + "/assessment", Story.assessment("SUITABLE", false)).expect(403);
        journey.staff("admin").post(consultation + "/assessment", Story.assessment("SUITABLE", false)).expect(403);
        story.doctor().post(consultation + "/start").ok();
        Map<String, Object> incomplete = Story.assessment("SUITABLE", false);
        incomplete.remove("estimatedStayDays");
        story.doctor().post(consultation + "/assessment", incomplete).expect(400);
        story.doctor().post(consultation + "/assessment", Story.assessment("SUITABLE", true)).ok();

        assertThat(story.api().get("/patient/consultations").expect(200).text("/0/assessment/proposedPlan")).isEqualTo("Total knee replacement.");
        Api.Reply agency = story.coordinator().get("/agency/patients/" + story.patientId() + "/consultations").expect(200);
        assertThat(agency.text("/0/assessment/outcome")).isEqualTo("SUITABLE");
        assertThat(agency.raw()).doesNotContain("osteoarthritis");
        assertThat(text("SELECT clinical_summary FROM treatment_assessments WHERE consultation_id = ?", story.consultationId())).startsWith("v1:");
    }

    @Test
    void anUnsuitablePatientReceivesNoQuotation() {
        Story story = journey.story("Not Suitable").due();
        story.doctor().post("/doctor/consultations/" + story.consultationId() + "/start").ok();
        Map<String, Object> assessment = json("outcome", "NOT_SUITABLE", "clinicalSummary", "Unstable heart disease.", "proposedPlan", "Treat the heart first.", "tourismClearance", false);
        story.doctor().post("/doctor/consultations/" + story.consultationId() + "/assessment", assessment).ok();
        story.desk().post("/hospital/quotations", story.quotation()).expect(409);
    }

    @Test
    void aQuotationStaysProvisionalUntilHospitalAndDoctorConfirmIt() {
        Story story = journey.story("Careful Prices").scheduled();
        story.desk().post("/hospital/quotations", story.quotation()).expect(409);
        story.assessed(false);
        Api.Reply draft = story.desk().post("/hospital/quotations", story.quotation()).expect(201);
        assertThat(draft.number("/totalInr")).isEqualByComparingTo("252002.50");
        assertThat(draft.at("/items/0/estimate").asBoolean()).isFalse();
        assertThat(draft.at("/items/2/estimate").asBoolean()).as("medicines can only be estimated").isTrue();
        String id = draft.text("/id");
        story.api().get("/quotations/" + id).expect(404);

        Api.Reply sent = story.desk().post("/hospital/quotations/" + id + "/send").ok();
        assertThat(sent.at("/provisional").asBoolean()).isTrue();
        assertThat(sent.text("/rate/currency")).isEqualTo("GBP");
        assertThat(sent.text("/rate/provider")).isNotBlank();
        assertThat(sent.text("/rate/takenAt")).isNotBlank();
        BigDecimal rate = sent.number("/rate/rate");
        story.api().post("/patient/quotations/" + id + "/accept").refused(409, "STILL_PROVISIONAL");
        journey.staff("dr.puthenveetil").post("/doctor/quotations/" + id + "/confirm").expect(404);
        assertThat(story.desk().post("/hospital/quotations/" + id + "/confirm").ok().at("/provisional").asBoolean()).as("the doctor is still missing").isTrue();
        assertThat(story.doctor().post("/doctor/quotations/" + id + "/confirm").ok().at("/provisional").asBoolean()).isFalse();

        jdbc.sql("INSERT INTO currency_rates (id, base_currency, quote_currency, rate, provider, fetched_at) VALUES (gen_random_uuid(), 'INR', 'GBP', ?, 'Later rate', now())").param(rate.multiply(new BigDecimal("1.1"))).update();
        assertThat(story.api().get("/quotations/" + id).expect(200).number("/rate/rate")).as("the rate of the quotation does not move").isEqualByComparingTo(rate);
        Api.Reply pdf = story.api().get("/quotations/" + id + "/pdf").expect(200);
        assertThat(pdf.raw()).startsWith("%PDF");
        assertThat(pdf.header("Content-Type")).isEqualTo("application/pdf");
        assertThat(story.api().get("/patient/quotations/compare?inquiryId=" + story.inquiryId()).expect(200).at("/lines")).hasSize(3);
        assertThat(story.api().post("/patient/quotations/" + id + "/accept").ok().text("/status")).isEqualTo("ACCEPTED");
        story.api().post("/patient/quotations/" + id + "/decline", Map.of("reason", "Changed my mind")).expect(409);
    }

    @Test
    void choosingOneHospitalEndsTheAccessOfTheOthers() {
        Story story = journey.story("Two Offers").submitted();
        UUID second = journey.hospital("samavani");
        story.coordinator().post("/agency/inquiries/" + story.inquiryId() + "/propose-hospitals", Map.of("hospitalIds", List.of(second), "message", "An alternative.")).ok();
        story.api().post("/patient/inquiries/" + story.inquiryId() + "/consent", Map.of("hospitalIds", List.of(second))).ok();
        story.forwarded();
        Api desk = journey.staff("desk.samavani");
        String path = "/hospital/inquiries/" + story.api().get("/patient/inquiries/" + story.inquiryId()).find("/cases", "/hospitalId", second).path("id").asString();
        assertThat(desk.get(path).expect(200).text("/medicalHistory")).isEqualTo(Story.HISTORY);
        story.chosen();
        assertThat(story.api().get("/patient/inquiries/" + story.inquiryId()).find("/cases", "/hospitalId", second).path("status").asString()).isEqualTo("NOT_SELECTED");
        Api.Reply after = desk.get(path).expect(200);
        assertThat(after.text("/medicalHistory")).isNull();
        assertThat(after.at("/documents")).isEmpty();
        desk.get("/documents/" + story.reportId() + "/download-url").expect(403);
    }

    @Test
    void withdrawnConsentClosesTheRecordsAtOnce() {
        Story story = journey.story("Changed Mind").accepted();
        String file = "/documents/" + story.reportId() + "/download-url";
        story.desk().get(file).expect(200);
        story.doctor().get(file).expect(200);
        Api.Reply consents = story.api().get("/patient/consents").expect(200);
        story.api().post("/patient/consents/" + consents.find("", "/type", "MEDICAL_DATA_SHARING").path("id").asString() + "/revoke").ok();
        story.desk().get(file).expect(403);
        story.doctor().get(file).expect(403, 404);
        assertThat(story.desk().get("/hospital/inquiries/" + story.caseId()).raw()).doesNotContain(Story.HISTORY);
        story.api().post("/patient/consents/" + consents.find("", "/type", "PRIVACY").path("id").asString() + "/revoke").refused(400, "CONSENT_REQUIRED");
    }

    @Test
    void afterTheTreatmentTheDoctorFollowsUpAndThePatientMayWriteAReview() {
        Story story = journey.story("Going Home").chosen();
        String base = "/hospital/inquiries/" + story.caseId();
        Map<String, Object> review = json("rating", 5, "title", "Back on my feet", "body", "Clear answers from the first call to the last check.", "displayName", "G. H.", "publishConsent", true);
        story.desk().post(base + "/admit").ok();
        story.api().post("/patient/reviews", review).refused(409, "NOTHING_TO_REVIEW");
        story.desk().post(base + "/discharge").refused(409, "DISCHARGE_SUMMARY_REQUIRED");
        story.desk().upload(base + "/documents?type=DISCHARGE_SUMMARY", "discharge.pdf", TestFiles.pdf()).expect(201);
        story.desk().post(base + "/discharge").ok();

        String followUp = story.doctor().post("/doctor/cases/" + story.caseId() + "/follow-ups", Map.of("title", "First week at home", "instructions", "Walk every two hours.",
                "dueAt", Instant.now().plus(Duration.ofDays(7)))).expect(201).text("/id");
        story.api().post("/patient/follow-ups/" + followUp + "/respond", Map.of("response", "The wound is red.", "needsAttention", true)).ok();
        assertThat(story.doctor().get("/doctor/follow-ups?needsAttention=true&size=100").expect(200).each("/items", "/id")).contains(followUp);
        assertThat(story.api().get("/patient/journey").text("/currentStage")).isEqualTo("POST_TREATMENT_FOLLOWUP");

        String id = story.api().post("/patient/reviews", review).expect(201).text("/id");
        assertThat(journey.visitor().get("/public/reviews?size=100").each("/items", "/id")).as("nothing is published without a check").doesNotContain(id);
        journey.staff("admin").post("/admin/reviews/" + id + "/moderate", Map.of("publish", true)).ok();
        assertThat(journey.visitor().get("/public/reviews?size=100").each("/items", "/id")).contains(id);
    }

    @Test
    void aPrivateReviewIsNeverPublished() {
        Story story = journey.story("Private Opinion").chosen();
        String base = "/hospital/inquiries/" + story.caseId();
        story.desk().post(base + "/admit").ok();
        story.desk().upload(base + "/documents?type=DISCHARGE_SUMMARY", "discharge.pdf", TestFiles.pdf()).expect(201);
        story.desk().post(base + "/discharge").ok();
        String id = story.api().post("/patient/reviews", json("rating", 3, "title", "Between us", "body", "The food could be better.", "displayName", "P. O.", "publishConsent", false)).expect(201).text("/id");
        journey.staff("admin").post("/admin/reviews/" + id + "/moderate", Map.of("publish", true)).refused(409, "NO_PUBLISH_CONSENT");
    }

    @Test
    void theCoordinatorKeepsOneRecordOfEverything() {
        Story story = journey.story("Busy Record").chosen();
        String base = "/agency/patients/" + story.patientId();
        assertThat(story.coordinator().get("/agency/tasks?patientId=" + story.patientId()).expect(200).at("/totalItems").asInt()).as("created when the quotation was accepted").isEqualTo(2);
        Api.Reply call = story.coordinator().post("/agency/tasks", Map.of("patientId", story.patientId(), "type", "CALL", "title", "Welcome call", "priority", "NORMAL", "dueAt", Instant.now().plus(Duration.ofDays(1)))).expect(201);
        assertThat(call.text("/patientTimeZone")).isEqualTo("Europe/London");
        assertThat(story.coordinator().put("/agency/tasks/" + call.text("/id") + "/status", Map.of("status", "DONE")).ok().text("/completedAt")).isNotNull();
        story.coordinator().post(base + "/notes", Map.of("body", "Prefers calls after 18:00.")).expect(201);

        story.api().post("/patient/messages", Map.of("body", "Hello, when can I fly?")).expect(201);
        assertThat(story.coordinator().get("/agency/conversations").expect(200).find("", "/patientId", story.patientId()).path("unread").asInt()).isEqualTo(1);
        story.coordinator().post(base + "/messages", Map.of("body", "Ask your doctor first, please.")).expect(201);
        assertThat(story.api().get("/patient/messages").each("", "/fromPatient")).containsExactly("true", "false");
        assertThat(text("SELECT string_agg(body, ' ') FROM messages m JOIN conversations c ON c.id = m.conversation_id WHERE c.patient_id = ?", story.patientId())).doesNotContain("fly");

        assertThat(story.coordinator().get(base + "/communications").expect(200).body()).hasSizeGreaterThan(3);
        assertThat(story.coordinator().get(base + "/activity").expect(200).at("/totalItems").asInt()).isGreaterThan(20);
        assertThat(story.api().get("/patient/data-export").expect(200).raw()).as("internal notes are not mixed into the patient's data").doesNotContain("Prefers calls");
    }

    @Test
    void anAdministratorCanMoveAPatientToAnotherCoordinator() {
        Story story = journey.story("Holiday Cover").submitted();
        Api admin = journey.staff("admin");
        String assign = "/admin/patients/" + story.patientId() + "/assign";
        String target = StreamSupport.stream(admin.get("/admin/coordinators").expect(200).body().spliterator(), false).filter(c -> !c.path("email").asString().equals(story.coordinatorMailbox() + Journey.DOMAIN)).findFirst().orElseThrow().path("id").asString();
        story.coordinator().post(assign, Map.of("coordinatorId", target, "reason", "Holiday cover")).expect(403);
        admin.post(assign, Map.of("coordinatorId", target, "reason", "Holiday cover")).expect(204);
        story.coordinator().get("/agency/patients/" + story.patientId()).expect(403);
        String mailbox = text("SELECT split_part(u.email, '@', 1) FROM coordinators c JOIN users u ON u.id = c.user_id WHERE c.id = ?::uuid", target);
        journey.staff(mailbox).get("/agency/patients/" + story.patientId()).expect(200);
        assertThat(count("SELECT count(*) FROM patient_assignments WHERE patient_id = ?", story.patientId())).as("the history stays").isEqualTo(2);
    }
}
