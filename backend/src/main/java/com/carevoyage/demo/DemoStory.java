package com.carevoyage.demo;

import com.carevoyage.auth.dto.AuthDtos.RegisterRequest;
import com.carevoyage.auth.service.AuthService;
import com.carevoyage.auth.service.TokenService.ClientInfo;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.security.AuthUserLoader;
import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.consultation.dto.ConsultationDtos.AssessmentRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.FollowUpAnswer;
import com.carevoyage.consultation.dto.ConsultationDtos.FollowUpRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.ProposeConsultationRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.SlotRequest;
import com.carevoyage.consultation.entity.AssessmentOutcome;
import com.carevoyage.consultation.service.ConsultationService;
import com.carevoyage.consultation.service.FollowUpService;
import com.carevoyage.consultation.service.SlotService;
import com.carevoyage.inquiry.dto.InquiryDtos.InquiryRequest;
import com.carevoyage.inquiry.dto.InquiryDtos.ProposeHospitalsRequest;
import com.carevoyage.inquiry.service.CaseService;
import com.carevoyage.inquiry.service.InquiryService;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DocumentReview;
import com.carevoyage.medicaldocument.entity.DocumentReviewStatus;
import com.carevoyage.medicaldocument.entity.DocumentType;
import com.carevoyage.medicaldocument.service.DocumentService;
import com.carevoyage.patient.dto.JourneyDtos.JourneyUpdate;
import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.JourneyStatus;
import com.carevoyage.patient.service.JourneyService;
import com.carevoyage.patient.service.PatientService;
import com.carevoyage.payment.dto.PaymentDtos.OfflinePaymentRequest;
import com.carevoyage.payment.dto.PaymentDtos.PayRequest;
import com.carevoyage.payment.entity.InvoiceType;
import com.carevoyage.payment.service.InvoiceService;
import com.carevoyage.payment.service.PaymentService;
import com.carevoyage.quotation.dto.QuotationDtos.QuotationItemRequest;
import com.carevoyage.quotation.dto.QuotationDtos.QuotationRequest;
import com.carevoyage.quotation.entity.ChargeCategory;
import com.carevoyage.quotation.service.QuotationService;
import com.carevoyage.travel.dto.TravelDtos.PlanRequest;
import com.carevoyage.travel.entity.ItineraryStatus;
import com.carevoyage.travel.service.ItineraryService;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.entity.UserStatus;
import com.carevoyage.user.repository.UserRepository;
import com.carevoyage.verification.service.VerificationService;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Plays the steps of a patient journey through the real services, so that demo data obeys every rule of the product.
 * After each step the time stamps it left behind are moved to the moment of the story.
 */
@Component
@Profile("!prod")
@ConditionalOnProperty("carevoyage.demo.enabled")
@RequiredArgsConstructor
class DemoStory {
    private static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");
    /** Audit entries keep the real time. The table accepts no changes, which is its purpose. */
    private static final List<String> TABLES = List.of("users", "patient_profiles", "patient_consents", "patient_journeys", "journey_history", "medical_documents", "identity_verifications", "identity_verification_events",
            "treatment_inquiries", "inquiry_hospitals", "consultations", "treatment_assessments", "quotations", "quotation_items", "invoices", "invoice_items", "payments", "refunds", "patient_assignments",
            "tasks", "conversations", "messages", "internal_notes", "patient_contacts", "follow_ups", "reviews", "travel_itineraries", "travel_bookings", "transport_bookings", "accommodation_bookings", "notifications", "leads",
            "data_requests");
    /** Moments chosen by the story itself. They are correct from the start. */
    private static final Set<String> FIXED = Set.of("consultations.scheduled_start", "consultations.scheduled_end", "follow_ups.due_at", "transport_bookings.pickup_at", "travel_bookings.starts_at",
            "travel_bookings.ends_at", "treatment_inquiries.first_consultation_at");

    /** One fictional patient on the way through the platform. */
    static final class Traveller {
        AuthUser me;
        String name;
        String country;
        UUID patientId;
        UUID inquiryId;
        final List<UUID> documents = new ArrayList<>();
        final Map<String, UUID> cases = new HashMap<>();
        final Map<String, UUID> quotations = new HashMap<>();
        String treatment;
    }

    private final CareVoyageProperties properties;
    private final JdbcClient jdbc;
    private final UserRepository users;
    private final AuthUserLoader loader;
    private final AuthService auth;
    private final PatientService patients;
    private final DocumentService documents;
    private final VerificationService verifications;
    private final InquiryService inquiries;
    private final CaseService cases;
    private final SlotService slots;
    private final ConsultationService consultations;
    private final FollowUpService followUps;
    private final QuotationService quotations;
    private final InvoiceService invoices;
    private final PaymentService payments;
    private final ItineraryService itineraries;
    private final JourneyService journeys;
    private final TransactionTemplate transactions;
    private final Clock clock;

    private final Map<String, AuthUser> staff = new HashMap<>();
    private final Map<String, List<String>> shiftStatements = new LinkedHashMap<>();
    private int slotCounter;

    // --- time -------------------------------------------------------------------------------------------------------

    void at(double daysAgo, Runnable steps) {
        Instant started = clock.instant().minusMillis(50);
        steps.run();
        if (daysAgo > 0) {
            shift(started, Duration.ofSeconds(Math.round(daysAgo * 86_400)));
        }
    }

    /** Full or half hour in India during the day, so that consultation times look plausible. */
    Instant moment(double daysAgo) {
        ZonedDateTime day = clock.instant().minusSeconds(Math.round(daysAgo * 86_400)).atZone(INDIA);
        return day.toLocalDate().atTime(10 + Math.floorMod(day.getDayOfYear(), 7), day.getMinute() < 30 ? 0 : 30).atZone(INDIA).toInstant();
    }

    /** A time during working hours in India that is not in the middle of the night for the patient. */
    private Instant callTime(double daysAgo, String country) {
        LocalDate day = day(daysAgo);
        int hour = switch (country) {
            case "US", "CA" -> 19;
            case "AU" -> 11;
            default -> 14;
        };
        return day.atTime(hour + day.getDayOfYear() % 2, 30).atZone(INDIA).toInstant();
    }

    LocalDate day(double daysAgo) {
        return moment(daysAgo).atZone(INDIA).toLocalDate();
    }

    private void shift(Instant started, Duration back) {
        if (shiftStatements.isEmpty()) {
            TABLES.forEach(this::prepare);
        }
        Timestamp from = Timestamp.from(started);
        transactions.executeWithoutResult(status -> {
            // Demo addresses receive nothing. The delivery log shows the message as sent.
            jdbc.sql("UPDATE notifications SET status = 'SENT', provider = 'demo', sent_at = now() WHERE status = 'QUEUED' AND created_at >= :from").param("from", from).update();
            shiftStatements.values().forEach(statements -> statements.forEach(sql ->
                    jdbc.sql(sql).param("from", from).param("until", Timestamp.from(clock.instant().plusMillis(50))).param("back", back.toSeconds()).update()));
        });
    }

    private void prepare(String table) {
        List<String> moments = columns(table, "timestamp with time zone").stream().filter(c -> !FIXED.contains(table + "." + c)).toList();
        List<String> changes = new ArrayList<>();
        List<String> touched = new ArrayList<>();
        for (String c : moments) {
            changes.add(c + " = CASE WHEN created_at >= :from OR " + c + " BETWEEN :from AND :until THEN " + c + " - make_interval(secs => :back) ELSE " + c + " END");
            touched.add(c + " BETWEEN :from AND :until");
        }
        shiftStatements.put(table, List.of("UPDATE " + table + " SET " + String.join(", ", changes) + " WHERE " + String.join(" OR ", touched)));
    }

    private List<String> columns(String table, String type) {
        return jdbc.sql("SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = :t AND data_type = :type ORDER BY ordinal_position")
                .param("t", table).param("type", type).query(String.class).list();
    }

    /** The rules compare due dates with today, so these two follow the story only when it is told. Call once at the end. */
    void settleDates(Traveller t) {
        jdbc.sql("UPDATE quotations SET valid_until = valid_until - (CURRENT_DATE - created_at::date) WHERE patient_id = :p").param("p", t.patientId).update();
        jdbc.sql("UPDATE invoices SET due_date = due_date - (CURRENT_DATE - created_at::date) WHERE patient_id = :p").param("p", t.patientId).update();
    }

    // --- people -----------------------------------------------------------------------------------------------------

    AuthUser staff(String mailbox) {
        return staff.computeIfAbsent(mailbox, m -> load(users.findByEmail(m + DemoAccounts.DOMAIN).orElseThrow().getId()));
    }

    private AuthUser load(UUID userId) {
        loader.evict(userId);
        return loader.load(userId).orElseThrow();
    }

    /** The first word of the hospital slug is the mailbox of its international desk. */
    AuthUser desk(String hospital) {
        return staff("desk." + hospital.split("-")[0]);
    }

    AuthUser doctor(String slug) {
        String[] parts = slug.split("-");
        return staff("dr." + parts[parts.length - 1]);
    }

    AuthUser coordinator(Traveller t) {
        // Before the first inquiry nobody is assigned yet. Then any coordinator may check the documents.
        return jdbc.sql("SELECT c.user_id FROM patient_assignments a JOIN coordinators c ON c.id = a.coordinator_id WHERE a.patient_id = :p AND a.ended_at IS NULL")
                .param("p", t.patientId).query(UUID.class).optional().map(this::load).orElseGet(() -> staff("coordinator"));
    }

    Traveller register(double daysAgo, String name, String country, String language, String zone, LocalDate born, String phone, String contact, String relation) {
        Traveller t = new Traveller();
        t.name = name;
        t.country = country;
        String email = name.toLowerCase(Locale.ROOT).replaceAll("[^a-z]+", ".") + DemoAccounts.DOMAIN;
        at(daysAgo, () -> {
            auth.register(new RegisterRequest(name, email, properties.demo().password(), phone, country, language, zone, born, contact, phone, relation, true, true, false), new ClientInfo("Demo data", "127.0.0.1"));
            transactions.executeWithoutResult(status -> {
                User user = users.findByEmail(email).orElseThrow();
                user.setStatus(UserStatus.ACTIVE);
                user.setEmailVerifiedAt(clock.instant());
                user.setLastLoginAt(clock.instant());
                users.flush();
                jdbc.sql("DELETE FROM one_time_codes WHERE user_id = :u").param("u", user.getId()).update();
                patients.onEmailVerified(user.getId());
                t.me = load(user.getId());
                t.patientId = t.me.patientId();
            });
        });
        return t;
    }

    void uploadIdentity(Traveller t) {
        documents.upload(t.me, t.patientId, DocumentType.PASSPORT, null, "passport-specimen.png", DemoFiles.passport(t.name, t.country));
        verifications.submit(t.me);
    }

    void verify(Traveller t, double submittedDaysAgo) {
        at(submittedDaysAgo, () -> uploadIdentity(t));
        at(submittedDaysAgo - 0.7, () -> {
            AuthUser coordinator = coordinator(t);
            UUID id = verificationOf(t);
            verifications.start(coordinator, id);
            verifications.approve(coordinator, id);
        });
    }

    UUID verificationOf(Traveller t) {
        return jdbc.sql("SELECT id FROM identity_verifications WHERE patient_id = :p").param("p", t.patientId).query(UUID.class).single();
    }

    UUID report(Traveller t, DocumentType type, double daysAgo, String title, String... findings) {
        LocalDate date = day(daysAgo);
        String filename = title.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-") + ".pdf";
        UUID id = documents.upload(t.me, t.patientId, type, date, filename, DemoFiles.report(title, t.name, date, "Demo clinic, " + t.country, List.of(findings))).id();
        t.documents.add(id);
        return id;
    }

    // --- medical path -----------------------------------------------------------------------------------------------

    void inquire(Traveller t, String treatment, String history, String city, LocalDate preferredDate, String language) {
        t.treatment = treatment;
        t.inquiryId = inquiries.create(t.me, new InquiryRequest(treatment, history, null, city, preferredDate, language, List.copyOf(t.documents))).summary().id();
    }

    /** Coordinator suggests the hospitals, the patient agrees and the coordinator forwards the case. */
    void forward(Traveller t, double daysAgo, String message, String... hospitals) {
        List<UUID> ids = Arrays.stream(hospitals).map(this::hospital).toList();
        AuthUser coordinator = coordinator(t);
        at(daysAgo + 1.1, () -> approveDocuments(t));
        at(daysAgo + 1, () -> inquiries.proposeHospitals(coordinator, t.inquiryId, new ProposeHospitalsRequest(ids, message)));
        at(daysAgo + 0.4, () -> inquiries.consent(t.me, t.inquiryId, ids));
        at(daysAgo, () -> inquiries.forward(coordinator, t.inquiryId).cases().forEach(c -> t.cases.put(c.hospitalSlug(), c.id())));
    }

    void approveDocuments(Traveller t) {
        documents.ofInquiry(t.inquiryId, false).forEach(d -> documents.review(coordinator(t), d.id(), new DocumentReview(DocumentReviewStatus.APPROVED, null)));
    }

    /** The coordinator closes the case. */
    void close(Traveller t, double daysAgo, JourneyStatus status, String reason) {
        boolean completed = status == JourneyStatus.COMPLETED;
        at(daysAgo, () -> journeys.update(coordinator(t), t.patientId, new JourneyUpdate(completed ? JourneyStage.COMPLETED : journeys.stageOf(t.patientId), status, null, null, reason)));
        jdbc.sql("UPDATE patient_journeys SET completion_date = :date WHERE patient_id = :p AND completion_date IS NOT NULL").param("date", day(daysAgo)).param("p", t.patientId).update();
    }

    private UUID hospital(String slug) {
        return jdbc.sql("SELECT id FROM hospitals WHERE slug = :s").param("s", slug).query(UUID.class).single();
    }

    void accept(Traveller t, double daysAgo, String hospital, String doctor) {
        at(daysAgo, () -> cases.accept(desk(hospital), t.cases.get(hospital), doctor(doctor).doctorId()));
    }

    void consult(Traveller t, double daysAgo, String hospital, String doctorSlug, AssessmentRequest assessment) {
        AuthUser doctor = doctor(doctorSlug);
        Instant free = clock.instant().truncatedTo(ChronoUnit.HOURS).plus(Duration.ofDays(100)).plus(Duration.ofHours(slotCounter++));
        UUID[] ids = new UUID[2];
        at(daysAgo + 3, () -> {
            ids[1] = slots.add(doctor, doctor.doctorId(), new SlotRequest(free, free.plus(Duration.ofMinutes(45)))).getFirst().id();
            ids[0] = consultations.propose(doctor, t.cases.get(hospital), new ProposeConsultationRequest(List.of(ids[1]), "en", false, "Please keep your list of medicines at hand.")).id();
        });
        at(daysAgo + 2, () -> consultations.selectSlot(t.me, ids[0], ids[1]));
        jdbc.sql("UPDATE consultations SET scheduled_start = now(), scheduled_end = now() + interval '30 minutes' WHERE id = :id").param("id", ids[0]).update();
        at(daysAgo, () -> {
            consultations.start(doctor, ids[0]);
            consultations.assess(doctor, ids[0], assessment);
        });
        Timestamp start = Timestamp.from(callTime(daysAgo, t.country));
        jdbc.sql("UPDATE consultations SET scheduled_start = :t, scheduled_end = CAST(:t AS timestamptz) + interval '30 minutes', started_at = :t, completed_at = CAST(:t AS timestamptz) + interval '27 minutes' WHERE id = :id")
                .param("t", start).param("id", ids[0]).update();
        jdbc.sql("UPDATE consultation_slots SET starts_at = :t, ends_at = CAST(:t AS timestamptz) + interval '30 minutes' WHERE id = :id").param("t", start).param("id", ids[1]).update();
        jdbc.sql("UPDATE treatment_inquiries SET first_consultation_at = :t WHERE id = :id AND (first_consultation_at IS NULL OR first_consultation_at > now() OR first_consultation_at > CAST(:t AS timestamptz))")
                .param("t", start).param("id", t.inquiryId).update();
    }

    static AssessmentRequest suitable(String summary, String plan, int stay, int recovery, boolean tours) {
        return new AssessmentRequest(AssessmentOutcome.SUITABLE, summary, plan, null, "Send a short update two and six weeks after you return home.", stay, recovery, tours);
    }

    void quote(Traveller t, double daysAgo, String hospital, String title, int surgery, int stay, int recovery) {
        UUID id = draft(t, daysAgo, hospital, title, surgery, stay, recovery);
        at(daysAgo, () -> quotations.send(desk(hospital), id));
        t.quotations.put(hospital, id);
    }

    /** Amounts are made up. They follow the price range of the fictional package. */
    UUID draft(Traveller t, double daysAgo, String hospital, String title, int surgery, int stay, int recovery) {
        List<UUID> created = new ArrayList<>();
        at(daysAgo, () -> {
            List<QuotationItemRequest> items = List.of(
                    line(ChargeCategory.HOSPITAL_CHARGES, "Operating theatre, implants and materials", 1, surgery * 35L / 100, false),
                    line(ChargeCategory.PROCEDURE, title, 1, surgery * 30L / 100, false),
                    line(ChargeCategory.DOCTOR_FEES, "Surgeon, anaesthetist and team", 1, surgery * 20L / 100, false),
                    line(ChargeCategory.ROOM, "Private room per night", stay, 7500, false),
                    line(ChargeCategory.MEDICATION, "Medicines during the stay", 1, surgery * 6L / 100, true),
                    line(ChargeCategory.DIAGNOSTICS, "Tests before and after surgery", 1, surgery * 4L / 100, true),
                    line(ChargeCategory.ADDITIONAL, "Interpreter and international desk", 1, 9000, false));
            created.add(quotations.create(desk(hospital), new QuotationRequest(t.cases.get(hospital), title, stay, recovery,
                    List.of("Flights, visa and accommodation outside the hospital", "Treatment of conditions found after admission", "Extra nights beyond the planned stay"),
                    "Demo quotation with fictional prices. The final bill follows the treatment you actually receive.", LocalDate.now(clock).plusDays(45), items)).id());
        });
        return created.getFirst();
    }

    private static QuotationItemRequest line(ChargeCategory category, String text, int quantity, long amount, boolean estimate) {
        return new QuotationItemRequest(category, text, quantity, BigDecimal.valueOf(Math.round(amount / 500.0) * 500), estimate);
    }

    void confirm(Traveller t, double daysAgo, String hospital, String doctorSlug) {
        at(daysAgo, () -> {
            quotations.confirm(desk(hospital), t.quotations.get(hospital));
            quotations.confirm(doctor(doctorSlug), t.quotations.get(hospital));
        });
    }

    /** The patient accepts, the coordinator issues the agency invoice and the patient pays it. */
    void acceptAndPay(Traveller t, double daysAgo, String hospital) {
        at(daysAgo, () -> quotations.accept(t.me, t.quotations.get(hospital)));
        UUID invoice = latestInvoice(t, InvoiceType.AGENCY_SERVICE);
        at(daysAgo - 0.5, () -> invoices.issue(coordinator(t), invoice));
        at(daysAgo - 1, () -> pay(t, invoice));
    }

    UUID latestInvoice(Traveller t, InvoiceType type) {
        return jdbc.sql("SELECT id FROM invoices WHERE patient_id = :p AND invoice_type = :type ORDER BY created_at DESC LIMIT 1").param("p", t.patientId).param("type", type.name()).query(UUID.class).single();
    }

    void pay(Traveller t, UUID invoice) {
        if ("sandbox".equals(properties.payments().provider())) {
            String currency = jdbc.sql("SELECT preferred_currency FROM patient_profiles WHERE id = :p").param("p", t.patientId).query(String.class).single();
            payments.finishSandbox(t.me, payments.pay(t.me, invoice, new PayRequest(currency, null), null).paymentId(), true);
        } else {
            AuthUser coordinator = coordinator(t);
            payments.recordOffline(coordinator, invoice, new OfflinePaymentRequest(invoices.detail(coordinator, invoice).outstandingInr(), "Bank transfer (demo)", LocalDate.now(clock)));
        }
    }

    void plan(Traveller t, double daysAgo, double arrivalDaysAgo, double departureDaysAgo, String city, int companions, ItineraryStatus status, String note) {
        at(daysAgo, () -> itineraries.savePlan(coordinator(t), t.patientId, new PlanRequest(day(arrivalDaysAgo), day(departureDaysAgo), city, companions, status, note)));
    }

    void admit(Traveller t, String hospital) {
        cases.admit(desk(hospital), t.cases.get(hospital));
    }

    void treat(Traveller t, double admittedDaysAgo, double dischargedDaysAgo, String hospital) {
        at(admittedDaysAgo, () -> cases.admit(desk(hospital), t.cases.get(hospital)));
        at(admittedDaysAgo - 0.8, () -> cases.startTreatment(desk(hospital), t.cases.get(hospital)));
        at(dischargedDaysAgo, () -> {
            AuthUser desk = desk(hospital);
            LocalDate date = day(dischargedDaysAgo);
            cases.addDocument(desk, t.cases.get(hospital), DocumentType.DISCHARGE_SUMMARY, date, "discharge-summary.pdf", DemoFiles.report("Discharge summary", t.name, date, "International desk (demo)",
                    List.of("Treatment finished as planned.", "Wound clean and dry at discharge.", "Continue the medicines on the attached list.", "Contact your coordinator if anything worries you.")));
            cases.discharge(desk, t.cases.get(hospital));
        });
    }

    /** Asked and answered in the past, or still open when answer is null. */
    void followUp(Traveller t, double createdDaysAgo, double dueDaysAgo, String doctorSlug, String hospital, String title, String instructions, String answer, boolean attention) {
        UUID[] id = new UUID[1];
        at(createdDaysAgo, () -> id[0] = followUps.createForCase(doctor(doctorSlug), t.cases.get(hospital), new FollowUpRequest(title, instructions, clock.instant().plus(Duration.ofDays(2)))).id());
        jdbc.sql("UPDATE follow_ups SET due_at = :due WHERE id = :id").param("due", Timestamp.from(clock.instant().minusSeconds(Math.round(dueDaysAgo * 86_400)))).param("id", id[0]).update();
        if (answer != null) {
            at(dueDaysAgo, () -> followUps.respond(t.me, id[0], new FollowUpAnswer(answer, attention)));
            if (!attention) {
                at(Math.max(0, dueDaysAgo - 1), () -> followUps.complete(doctor(doctorSlug), id[0]));
            }
        }
    }

    /** Reminders that the product created for the care team along the way are done in a finished story. */
    void finishTasks(Traveller t) {
        settleDates(t);
        jdbc.sql("UPDATE tasks SET status = 'DONE', completed_at = created_at + interval '5 hours', updated_at = created_at + interval '5 hours' WHERE patient_id = :p AND status IN ('OPEN', 'IN_PROGRESS')")
                .param("p", t.patientId).update();
    }
}
