package com.carevoyage.support;

import lombok.Getter;
import lombok.experimental.Accessors;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * One knee patient on the way from the first document to the accepted quotation. Each step runs the steps before it,
 * so a test starts exactly where it needs to.
 */
@Getter
@Accessors(fluent = true)
public class Story {
    public static final String HISTORY = "Pain in the left knee for six years, two injections, high blood pressure.";
    public static final String HOSPITAL = "palmgrove";
    public static final String DOCTOR = "elavumkal";

    private final Journey journey;
    private final JdbcClient jdbc;
    private final Person patient;
    private final Api api;
    private Api coordinator;
    private Api desk;
    private Api doctor;
    private String coordinatorMailbox;
    private UUID passportId;
    private UUID reportId;
    private UUID inquiryId;
    private UUID verificationId;
    private UUID caseId;
    private UUID consultationId;
    private UUID quotationId;
    private String quotationReference;
    private boolean verified;
    private boolean accepted;
    private boolean assessed;
    private boolean confirmed;
    private boolean chosen;

    Story(Journey journey, JdbcClient jdbc, Person patient) {
        this.journey = journey;
        this.jdbc = jdbc;
        this.patient = patient;
        this.api = patient.api();
    }

    public UUID patientId() {
        return patient.patientId();
    }

    /** Documents are uploaded, the identity check is requested and the inquiry is sent. */
    public Story submitted() {
        if (inquiryId == null) {
            passportId = api.upload("/patient/documents?type=PASSPORT", "passport.png", TestFiles.png()).expect(201).id("/id");
            api.post("/patient/verification/submit").ok();
            reportId = api.upload("/patient/documents?type=MEDICAL_REPORT", "knee report.pdf", TestFiles.pdf()).expect(201).id("/id");
            inquiryId = api.post("/patient/inquiries", Map.of("treatmentSlug", "total-knee-replacement", "medicalHistory", HISTORY, "preferredLanguage", "en",
                    "documentIds", List.of(reportId))).expect(201).id("/summary/id");
            coordinatorMailbox = jdbc.sql("""
                    SELECT split_part(u.email, '@', 1) FROM patient_assignments a JOIN coordinators c ON c.id = a.coordinator_id JOIN users u ON u.id = c.user_id
                    WHERE a.patient_id = :id AND a.ended_at IS NULL""").param("id", patientId()).query(String.class).single();
            coordinator = journey.staff(coordinatorMailbox);
            verificationId = jdbc.sql("SELECT id FROM identity_verifications WHERE patient_id = :id").param("id", patientId()).query(UUID.class).single();
        }
        return this;
    }

    public Story verified() {
        submitted();
        if (!verified) {
            coordinator.post("/agency/verifications/" + verificationId + "/start").ok();
            coordinator.post("/agency/verifications/" + verificationId + "/approve").ok();
            verified = true;
        }
        return this;
    }

    /** The patient agrees to share the records and the hospital receives the case. */
    public Story forwarded() {
        verified();
        if (caseId == null) {
            UUID hospital = journey.hospital(HOSPITAL);
            coordinator.post("/agency/documents/" + reportId + "/review", Map.of("status", "APPROVED")).ok();
            coordinator.post("/agency/inquiries/" + inquiryId + "/propose-hospitals", Map.of("hospitalIds", List.of(hospital), "message", "A good match.")).ok();
            api.post("/patient/inquiries/" + inquiryId + "/consent", Map.of("hospitalIds", List.of(hospital))).ok();
            caseId = UUID.fromString(coordinator.post("/agency/inquiries/" + inquiryId + "/forward").ok().find("/cases", "/hospitalId", hospital).path("id").asString());
            desk = journey.staff("desk." + HOSPITAL);
            doctor = journey.staff("dr." + DOCTOR);
        }
        return this;
    }

    public Story accepted() {
        forwarded();
        if (!accepted) {
            desk.post("/hospital/inquiries/" + caseId + "/accept", Map.of("doctorId", journey.doctor(DOCTOR))).ok();
            accepted = true;
        }
        return this;
    }

    /** The doctor offers one time and the patient books it. */
    public Story scheduled() {
        accepted();
        if (consultationId == null) {
            UUID slot = freeSlots(30).getFirst();
            consultationId = doctor.post("/doctor/cases/" + caseId + "/propose-consultation", Map.of("slotIds", List.of(slot), "language", "en", "interpreterRequired", false)).expect(201).id("/id");
            api.post("/patient/consultations/" + consultationId + "/select-slot", Map.of("slotId", slot)).ok();
        }
        return this;
    }

    /** Publishes availability on a day no other test uses. */
    public List<UUID> freeSlots(int minutes) {
        Instant from = freeDay();
        List<UUID> slots = new ArrayList<>();
        doctor.post("/doctor/slots", Map.of("from", from, "until", from.plusSeconds(minutes * 60L))).expect(201).body().forEach(s -> slots.add(UUID.fromString(s.path("id").asString())));
        return slots;
    }

    public static Instant freeDay() {
        int n = Journey.next();
        return LocalDate.now(ZoneOffset.UTC).plusDays(3 + n % 110).atStartOfDay(ZoneOffset.UTC).toInstant().plusSeconds(3 * 3600L + (n / 110) * 7200L);
    }

    /** Moves the appointment to a few minutes from now, so that it can be held. */
    public Story due() {
        scheduled();
        jdbc.sql("UPDATE consultations SET scheduled_start = now() + interval '5 minutes', scheduled_end = now() + interval '35 minutes' WHERE id = :id").param("id", consultationId).update();
        return this;
    }

    public Story assessed(boolean tourism) {
        if (!assessed) {
            due();
            doctor.post("/doctor/consultations/" + consultationId + "/start").ok();
            doctor.post("/doctor/consultations/" + consultationId + "/assessment", assessment("SUITABLE", tourism)).ok();
            assessed = true;
        }
        return this;
    }

    public static Map<String, Object> assessment(String outcome, boolean tourism) {
        return Api.json("outcome", outcome, "clinicalSummary", "Advanced osteoarthritis of the left knee.", "proposedPlan", "Total knee replacement.", "estimatedStayDays", 5,
                "estimatedRecoveryDays", 21, "tourismClearance", tourism);
    }

    public Map<String, Object> quotation() {
        return Api.json("caseId", caseId, "title", "Total knee replacement, left", "estimatedStayDays", 5, "estimatedRecoveryDays", 21, "exclusions", List.of("Treatment of unrelated conditions"),
                "terms", "Test quotation with fictional prices.", "validUntil", LocalDate.now().plusDays(45), "items", List.of(
                        Map.of("category", "PROCEDURE", "description", "Total knee replacement", "quantity", 1, "unitAmountInr", 185000),
                        Map.of("category", "ROOM", "description", "Single room, per night", "quantity", 5, "unitAmountInr", new BigDecimal("9000.50")),
                        Map.of("category", "MEDICATION", "description", "Hospital pharmacy", "quantity", 1, "unitAmountInr", 22000)));
    }

    /** Sent and confirmed by the hospital and the doctor. */
    public Story quoted() {
        assessed(false);
        if (!confirmed) {
            Api.Reply draft = desk.post("/hospital/quotations", quotation()).expect(201);
            quotationId = draft.id("/id");
            quotationReference = draft.text("/reference");
            desk.post("/hospital/quotations/" + quotationId + "/send").ok();
            desk.post("/hospital/quotations/" + quotationId + "/confirm").ok();
            doctor.post("/doctor/quotations/" + quotationId + "/confirm").ok();
            confirmed = true;
        }
        return this;
    }

    public Story chosen() {
        quoted();
        if (!chosen) {
            api.post("/patient/quotations/" + quotationId + "/accept").ok();
            chosen = true;
        }
        return this;
    }

    /** A signed-in coordinator who does not look after this patient. */
    public Api otherCoordinator() {
        submitted();
        return journey.staff(Stream.of("coordinator", "coordinator.french", "coordinator.arabic").filter(m -> !m.equals(coordinatorMailbox)).findFirst().orElseThrow());
    }
}
