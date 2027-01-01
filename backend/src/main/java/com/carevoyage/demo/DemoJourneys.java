package com.carevoyage.demo;

import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.geo.GeoPoint;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.consultation.dto.ConsultationDtos.ProposeConsultationRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.SlotRequest;
import com.carevoyage.consultation.service.ConsultationService;
import com.carevoyage.consultation.service.SlotService;
import com.carevoyage.coordinator.dto.CoordinatorDtos.ContactRequest;
import com.carevoyage.coordinator.dto.CoordinatorDtos.TaskRequest;
import com.carevoyage.coordinator.entity.ContactChannel;
import com.carevoyage.coordinator.entity.TaskPriority;
import com.carevoyage.coordinator.entity.TaskType;
import com.carevoyage.coordinator.service.MessageService;
import com.carevoyage.coordinator.service.PatientCareService;
import com.carevoyage.coordinator.service.TaskService;
import com.carevoyage.hospital.dto.HospitalDtos.AccreditationRequest;
import com.carevoyage.hospital.dto.HospitalDtos.PackageRequest;
import com.carevoyage.hospital.service.HospitalPackageService;
import com.carevoyage.hospital.service.HospitalService;
import com.carevoyage.inquiry.dto.InquiryDtos.MissingDocumentsRequest;
import com.carevoyage.inquiry.dto.LeadDtos.LeadRequest;
import com.carevoyage.inquiry.entity.LeadType;
import com.carevoyage.inquiry.service.InquiryService;
import com.carevoyage.inquiry.service.LeadService;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DocumentReview;
import com.carevoyage.medicaldocument.entity.DocumentReviewStatus;
import com.carevoyage.medicaldocument.entity.DocumentType;
import com.carevoyage.medicaldocument.service.DocumentService;
import com.carevoyage.patient.entity.JourneyStatus;
import com.carevoyage.patient.service.DataRightsService;
import com.carevoyage.payment.dto.PaymentDtos.InvoiceItemRequest;
import com.carevoyage.payment.dto.PaymentDtos.InvoiceRequest;
import com.carevoyage.payment.dto.PaymentDtos.OfflinePaymentRequest;
import com.carevoyage.payment.dto.PaymentDtos.RefundRequest;
import com.carevoyage.payment.entity.InvoiceType;
import com.carevoyage.payment.service.InvoiceService;
import com.carevoyage.payment.service.PaymentService;
import com.carevoyage.payment.service.RefundService;
import com.carevoyage.quotation.service.QuotationService;
import com.carevoyage.review.dto.ReviewDtos.ReviewRequest;
import com.carevoyage.review.service.ReviewService;
import com.carevoyage.travel.dto.TravelDtos.DriverRequest;
import com.carevoyage.travel.dto.TravelDtos.ServiceBookingRequest;
import com.carevoyage.travel.dto.TravelDtos.StayRequest;
import com.carevoyage.travel.dto.TravelDtos.TransportRequest;
import com.carevoyage.travel.dto.TravelDtos.TravelRequest;
import com.carevoyage.travel.entity.BookingStatus;
import com.carevoyage.travel.entity.ItineraryStatus;
import com.carevoyage.travel.entity.TravelServiceType;
import com.carevoyage.travel.service.ItineraryService;
import com.carevoyage.travel.service.PartnerBookingService;
import com.carevoyage.user.repository.UserRepository;
import com.carevoyage.verification.dto.VerificationDtos.ResubmissionRequest;
import com.carevoyage.verification.service.VerificationService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

/** Fictional patients at every stage, so that each dashboard has something to show. Runs once on an empty development database. */
@Slf4j
@Component
@Order(20)
@Profile("!prod")
@ConditionalOnProperty("carevoyage.demo.enabled")
@RequiredArgsConstructor
public class DemoJourneys implements ApplicationRunner {
    private static final String SAMAVANI = "samavani-institute-bengaluru";
    private static final String NORTHLIGHT = "northlight-hospital-gurugram";
    private static final String HARBOURLINE = "harbourline-heart-chennai";
    private static final String PALMGROVE = "palmgrove-orthopaedic-kochi";
    private static final String ROSESTONE = "rosestone-eye-dental-jaipur";
    private static final String BANYAN = "banyan-court-pune";
    private static final String DECCAN = "deccan-arc-hyderabad";

    private enum Ending {
        TREATED, DECLINED, CLOSED
    }

    private record Past(int daysAgo, String name, String country, String language, String zone, int born, String treatment, String title, String hospital, String doctor, int price, Ending ending, int rating) {
    }

    private final DemoStory story;
    private final UserRepository users;
    private final JdbcClient jdbc;
    private final Clock clock;
    private final SlotService slots;
    private final VerificationService verifications;
    private final DocumentService documents;
    private final InquiryService inquiries;
    private final ConsultationService consultations;
    private final QuotationService quotations;
    private final InvoiceService invoices;
    private final PaymentService payments;
    private final RefundService refunds;
    private final ItineraryService itineraries;
    private final PartnerBookingService partnerBookings;
    private final MessageService messages;
    private final PatientCareService care;
    private final TaskService tasks;
    private final ReviewService reviews;
    private final LeadService leads;
    private final HospitalPackageService packages;
    private final HospitalService hospitals;
    private final DataRightsService dataRights;

    @Override
    public void run(ApplicationArguments args) {
        keepAvailability();
        if (users.findByEmail("margaret.holloway" + DemoAccounts.DOMAIN).isPresent()) {
            return;
        }
        long started = System.nanoTime();
        history();
        margaret();
        thomas();
        claire();
        daniel();
        layla();
        hannah();
        omar();
        jonas();
        office();
        jdbc.sql("UPDATE notifications SET read_at = created_at + interval '3 hours' WHERE read_at IS NULL AND created_at < now() - interval '5 days'").update();
        log.info("Demo journeys created in {} s", (System.nanoTime() - started) / 1_000_000_000);
    }

    /** Doctors of the demo always have free consultation times in the next two weeks. */
    private void keepAvailability() {
        ZoneId india = ZoneId.of("Asia/Kolkata");
        jdbc.sql("""
                SELECT d.slug FROM doctors d WHERE d.is_demo AND d.status = 'VERIFIED' AND d.user_id IS NOT NULL
                  AND (SELECT count(*) FROM consultation_slots s WHERE s.doctor_id = d.id AND s.status = 'AVAILABLE' AND s.starts_at BETWEEN now() AND now() + interval '14 days') < 4
                ORDER BY d.slug""").query(String.class).list().forEach(slug -> {
            AuthUser doctor = story.doctor(slug);
            int added = 0;
            for (int i = 1; i <= 14 && added < 5; i++) {
                LocalDate day = LocalDate.now(clock.withZone(india)).plusDays(i);
                if (day.getDayOfWeek() == DayOfWeek.SUNDAY || (i + slug.length()) % 2 == 0) {
                    continue;
                }
                Instant from = day.atTime(13 + slug.length() % 4, 30).atZone(india).toInstant();
                try {
                    slots.add(doctor, doctor.doctorId(), new SlotRequest(from, from.plus(Duration.ofMinutes(100))));
                    added++;
                } catch (ApiException overlap) {
                    log.debug("Free times of {} on {} already exist", slug, day);
                }
            }
        });
    }

    /** Treated, back home and in the follow-up phase. */
    private void margaret() {
        DemoStory.Traveller t = story.register(168, "Margaret Holloway", "GB", "en", "Europe/London", LocalDate.of(1958, 3, 14), "+44 7700 900118", "Peter Holloway", "Husband");
        story.verify(t, 167);
        story.at(165, () -> {
            story.report(t, DocumentType.MEDICAL_REPORT, 180, "Orthopaedic letter", "Advanced wear of the right knee joint.", "Walking distance about 300 metres.", "Physiotherapy and injections brought short relief only.");
            story.report(t, DocumentType.IMAGING_REPORT, 178, "X-ray report right knee", "Narrowed joint space on the inner side.", "No fracture.");
            story.report(t, DocumentType.LAB_REPORT, 170, "Blood test results", "Haemoglobin 13.4 g/dL", "Creatinine 0.8 mg/dL", "HbA1c 5.6 %");
            story.inquire(t, "total-knee-replacement", "My right knee has hurt for six years and I can no longer climb stairs without pain. The waiting time at home is 14 months. I am otherwise active and take one tablet for blood pressure.", "Kochi", null, "en");
        });
        story.forward(t, 162, "Palmgrove specialises in joints and has a recovery residence next door.", PALMGROVE);
        story.accept(t, 161, PALMGROVE, "dr-thomas-elavumkal");
        story.consult(t, 155, PALMGROVE, "dr-thomas-elavumkal", DemoStory.suitable("Advanced osteoarthritis of the right knee. General health allows surgery.", "Total knee replacement on the right side, physiotherapy from the first day.", 5, 21, true));
        story.quote(t, 152, PALMGROVE, "Total knee replacement, right side", 330_000, 5, 21);
        story.confirm(t, 151, PALMGROVE, "dr-thomas-elavumkal");
        story.acceptAndPay(t, 148, PALMGROVE);
        story.plan(t, 140, 118, 95, "Kochi", 1, ItineraryStatus.CONFIRMED, "Peter travels with you. The residence has a step-free bathroom.");
        story.at(139, () -> {
            AuthUser c = story.coordinator(t);
            itineraries.saveService(c, t.patientId, null, new ServiceBookingRequest(TravelServiceType.FLIGHT, BookingStatus.COMPLETED, "London to Kochi, two travellers", "Aisle seats with extra leg room", "Demo Airways",
                    "DEMO7K", story.moment(119), story.moment(118), "London", "Kochi", BigDecimal.valueOf(148_000), null, "CV 512", null));
            itineraries.saveService(c, t.patientId, null, new ServiceBookingRequest(TravelServiceType.VISA, BookingStatus.COMPLETED, "Medical visa and attendant visa", "Invitation letter sent by the hospital", null, null,
                    null, null, null, null, BigDecimal.valueOf(18_000), null, null, null));
            itineraries.saveTransport(c, t.patientId, null, new TransportRequest(TravelServiceType.AIRPORT_PICKUP, BookingStatus.COMPLETED, story.moment(118), "Kochi airport, arrivals", "Backwater Recovery Residences",
                    "DM204", 2, true, "Anil Varghese", "+91 00000 00000", "White van with ramp", BigDecimal.valueOf(3_200), partner("travel"), null));
            itineraries.saveStay(c, t.patientId, null, new StayRequest(stay("Backwater Recovery Residences"), BookingStatus.COMPLETED, story.day(110), story.day(95), 2, true, null, "BRR-118", partner("travel"), "Twin room"));
        });
        story.plan(t, 118, 118, 95, "Kochi", 1, ItineraryStatus.ARRIVED, null);
        story.treat(t, 116, 110, PALMGROVE);
        story.plan(t, 95, 118, 95, "Kochi", 1, ItineraryStatus.COMPLETED, null);
        story.followUp(t, 109, 81, "dr-thomas-elavumkal", PALMGROVE, "Four weeks after surgery", "How far can you bend the knee? Do you still need the walking stick? Any redness or fever?",
                "I walk 2 km without the stick and climb stairs again. No fever, the scar looks fine.", false);
        story.followUp(t, 80, -9, "dr-thomas-elavumkal", PALMGROVE, "Six-month check", "Please send a photo of the scar and tell us how far you walk without a break.", null, false);
        story.at(70, () -> reviews.submit(t.me, new ReviewRequest(5, "I climb stairs again", "One person looked after everything from the visa to the flight home. I always knew what came next and what it would cost.", "Margaret H.", true)));
        story.at(69, () -> publishReview(t));
        conversation(t, 139, "Can Peter stay with me in the hospital room?", "Yes. The private room has a bed for one companion, and breakfast is included for both of you.");
        story.finishTasks(t);
    }

    /** In hospital right now. One refund waits for an administrator. */
    private void thomas() {
        DemoStory.Traveller t = story.register(74, "Thomas Bergeron", "CA", "en", "America/Toronto", LocalDate.of(1960, 12, 3), "+1 416 555 0143", "Louise Bergeron", "Wife");
        story.verify(t, 73);
        story.at(71, () -> {
            story.report(t, DocumentType.MEDICAL_REPORT, 85, "Cardiology letter", "Severe narrowing of the aortic valve.", "Short of breath after one flight of stairs.");
            story.report(t, DocumentType.IMAGING_REPORT, 82, "Echocardiogram report", "Valve area 0.8 square centimetres.", "Pump function of the heart is normal.");
            story.report(t, DocumentType.LAB_REPORT, 75, "Blood test results", "Haemoglobin 14.1 g/dL", "INR 1.0", "Creatinine 1.0 mg/dL");
            story.inquire(t, "heart-valve-replacement", "My cardiologist recommends replacing the aortic valve within the next months. I am short of breath when I climb stairs. No earlier operations, no allergies.", "Chennai", null, "en");
        });
        story.forward(t, 69, "Harbourline is a heart centre with experience in valve surgery.", HARBOURLINE);
        story.accept(t, 68, HARBOURLINE, "dr-yusuf-kandahar");
        story.consult(t, 60, HARBOURLINE, "dr-yusuf-kandahar", DemoStory.suitable("Severe aortic stenosis with symptoms. Heart function preserved.", "Aortic valve replacement, choice of valve after the tests in Chennai.", 9, 28, false));
        story.quote(t, 57, HARBOURLINE, "Aortic valve replacement", 620_000, 9, 28);
        story.confirm(t, 56, HARBOURLINE, "dr-yusuf-kandahar");
        story.acceptAndPay(t, 52, HARBOURLINE);
        story.plan(t, 45, 6, -27, "Chennai", 1, ItineraryStatus.CONFIRMED, "Louise stays in the guest house next to the hospital.");
        UUID[] invoice = new UUID[1];
        story.at(40, () -> {
            AuthUser c = story.coordinator(t);
            itineraries.saveStay(c, t.patientId, null, new StayRequest(stay("Marina Rest House"), BookingStatus.IN_PROGRESS, story.day(6), story.day(-27), 2, true, null, "MRH-552", partner("travel"), "Twin room"));
            itineraries.saveTransport(c, t.patientId, null, new TransportRequest(TravelServiceType.AIRPORT_PICKUP, BookingStatus.COMPLETED, story.moment(6), "Chennai airport, arrivals", "Marina Rest House", "DM318", 2, false,
                    "Ravi Kumar", "+91 00000 00000", "Silver sedan", BigDecimal.valueOf(2_400), partner("travel"), null));
            invoice[0] = invoices.create(c, new InvoiceRequest(t.patientId, InvoiceType.TRAVEL, null, LocalDate.now(clock).plusDays(10), "Guest house and transfers in Chennai", BigDecimal.valueOf(5),
                    List.of(new InvoiceItemRequest("Guest house, 33 nights", 33, BigDecimal.valueOf(3_200)), new InvoiceItemRequest("Airport pickup", 1, BigDecimal.valueOf(2_400))))).id();
            invoices.issue(c, invoice[0]);
        });
        story.at(37, () -> story.pay(t, invoice[0]));
        story.plan(t, 6, 6, -27, "Chennai", 1, ItineraryStatus.ARRIVED, null);
        story.at(4, () -> {
            AuthUser c = story.coordinator(t);
            UUID payment = payments.search(c, null, t.patientId, invoice[0], 0, 1).items().getFirst().id();
            refunds.request(c, new RefundRequest(payment, BigDecimal.valueOf(6_720), "Louise sleeps in the hospital for two nights. The guest house does not charge them."));
        });
        story.at(3, () -> story.admit(t, HARBOURLINE));
        conversation(t, 5, "We arrived safely. The driver was already waiting.", "Good to hear. Admission is on the agreed day at 9:00. Please bring your medicines and the original reports.");
        story.finishTasks(t);
    }

    /** Accepted a quotation and prepares the journey. */
    private void claire() {
        DemoStory.Traveller t = story.register(48, "Claire Dubois", "FR", "fr", "Europe/Paris", LocalDate.of(1979, 11, 21), "+33 1 99 00 12 34", "Hugo Dubois", "Brother");
        story.verify(t, 47);
        story.at(45, () -> {
            story.report(t, DocumentType.MEDICAL_REPORT, 60, "Spine specialist letter", "Slipped vertebra in the lower back.", "Pain in the left leg for 11 months.");
            story.report(t, DocumentType.IMAGING_REPORT, 55, "MRI report lower spine", "Forward slip of L4 on L5, grade 1.", "Narrowed nerve canal on the left.");
            story.report(t, DocumentType.LAB_REPORT, 50, "Blood test results", "Haemoglobin 13.0 g/dL", "CRP 2 mg/L");
            story.inquire(t, "spinal-fusion", "Lower back pain that moves into my left leg. Two years of physiotherapy did not help. I work as a teacher and would like to travel during the winter holidays.", "Kochi", LocalDate.now(clock).plusDays(18), "fr");
        });
        story.forward(t, 41, "Dr. Puthenveetil treats spine and joints, and the residence is close to the hospital.", PALMGROVE);
        story.accept(t, 40, PALMGROVE, "dr-nisha-puthenveetil");
        story.consult(t, 33, PALMGROVE, "dr-nisha-puthenveetil", DemoStory.suitable("Stable general health. Symptoms fit the MRI.", "Fusion of L4 and L5. Walking from the second day.", 6, 28, true));
        story.quote(t, 28, PALMGROVE, "Spinal fusion L4/L5", 480_000, 6, 28);
        story.confirm(t, 27, PALMGROVE, "dr-nisha-puthenveetil");
        story.acceptAndPay(t, 19, PALMGROVE);
        story.plan(t, 14, -16, -47, "Kochi", 1, ItineraryStatus.PLANNING, "Your brother travels with you. We are waiting for the visa appointment.");
        UUID[] pickup = new UUID[1];
        story.at(12, () -> {
            AuthUser c = story.coordinator(t);
            itineraries.saveService(c, t.patientId, null, new ServiceBookingRequest(TravelServiceType.VISA, BookingStatus.IN_PROGRESS, "Medical visa and attendant visa", "Invitation letter issued, appointment requested", null, null,
                    null, null, null, null, BigDecimal.valueOf(18_000), null, null, null));
            itineraries.saveStay(c, t.patientId, null, new StayRequest(stay("Backwater Recovery Residences"), BookingStatus.CONFIRMED, story.day(-24), story.day(-47), 2, true, null, "BRR-204", partner("travel"), "Twin room"));
            pickup[0] = itineraries.saveTransport(c, t.patientId, null, new TransportRequest(TravelServiceType.AIRPORT_PICKUP, BookingStatus.CONFIRMED, story.moment(-16), "Kochi airport, arrivals",
                    "Palmgrove Orthopaedic Centre", "DM512", 2, true, null, null, null, BigDecimal.valueOf(3_200), partner("travel"), new GeoPoint(new BigDecimal("10.15194"), new BigDecimal("76.40194")))).entries().stream()
                    .filter(e -> e.type() == TravelServiceType.AIRPORT_PICKUP).findFirst().orElseThrow().id();
        });
        story.at(9, () -> partnerBookings.assignDriver(story.staff("travel"), pickup[0], new DriverRequest("Anil Varghese", "+91 00000 00000", "White van with ramp")));
        story.at(6, () -> {
            AuthUser c = story.coordinator(t);
            invoices.issue(c, invoices.create(c, new InvoiceRequest(t.patientId, InvoiceType.TRAVEL, null, LocalDate.now(clock).plusDays(12), "Accommodation deposit and airport pickup", BigDecimal.valueOf(5),
                    List.of(new InvoiceItemRequest("Recovery residence, deposit", 1, BigDecimal.valueOf(35_000)), new InvoiceItemRequest("Airport pickup with wheelchair ramp", 1, BigDecimal.valueOf(3_200))))).id());
            UUID deposit = invoices.create(c, new InvoiceRequest(t.patientId, InvoiceType.HOSPITAL, hospitalId(PALMGROVE), LocalDate.now(clock).plusDays(20), "Paid directly to the hospital", BigDecimal.ZERO,
                    List.of(new InvoiceItemRequest("Admission deposit", 1, BigDecimal.valueOf(150_000))))).id();
            invoices.issue(c, deposit);
            payments.recordOffline(c, deposit, new OfflinePaymentRequest(BigDecimal.valueOf(60_000), "Bank transfer to the hospital", LocalDate.now(clock)));
        });
        story.at(2, () -> itineraries.request(t.me, new TravelRequest(TravelServiceType.HOSPITAL_TRANSFER, "Transfer to the residence after discharge, please", story.moment(-24), "Palmgrove Orthopaedic Centre",
                "Backwater Recovery Residences", null, 2, true, null, null, null, false)));
        story.at(1.5, () -> itineraries.request(t.me, new TravelRequest(TravelServiceType.SIM_CARD, "One SIM card with internet for four weeks", null, null, null, null, null, false, null, null, null, false)));
        conversation(t, 11, "Is the hospital food vegetarian?", "Yes, vegetarian and vegan menus are available. I have added a note to your file.");
        story.at(0.6, () -> messages.send(t.me, t.patientId, "Bonjour, the consulate offers me an appointment on Tuesday. Which papers should I bring?"));
        story.at(5, () -> care.addNote(story.coordinator(t), t.patientId, "Prefers calls after 17:00 Paris time. Brother Hugo handles the flights."));
        story.at(1, () -> tasks.create(story.coordinator(t), new TaskRequest(t.patientId, null, TaskType.CALL, "Call Claire about the visa appointment", "Check invitation letter and hospital letter", TaskPriority.HIGH,
                clock.instant().plus(Duration.ofDays(2)))));
        story.at(0.5, () -> care.logContact(story.coordinator(t), t.patientId, new ContactRequest(ContactChannel.PHONE, true, "Claire asked which papers the consulate needs. I promised to send the list today.", null)));
        story.at(0.4, () -> {
            UUID letter = tasks.create(story.coordinator(t), new TaskRequest(t.patientId, null, TaskType.TRAVEL, "Get the hospital letter for the visa", "The consulate appointment is on Tuesday", TaskPriority.HIGH,
                    clock.instant().plus(Duration.ofDays(1)))).id();
            tasks.escalate(story.coordinator(t), letter, "The hospital has not answered for three days and the appointment cannot move.");
        });
        story.settleDates(t);
    }

    /** Compares two quotations. One of them is still provisional. */
    private void daniel() {
        DemoStory.Traveller t = story.register(39, "Daniel Whitford", "US", "en", "America/Chicago", LocalDate.of(1964, 9, 2), "+1 312 555 0168", "Karen Whitford", "Wife");
        story.verify(t, 38);
        story.at(36, () -> {
            story.report(t, DocumentType.MEDICAL_REPORT, 50, "Cardiology letter", "Narrowed coronary arteries, three vessels.", "Chest pressure during exercise.");
            story.report(t, DocumentType.IMAGING_REPORT, 48, "Angiogram report", "Left anterior descending artery 80 % narrowed.", "Right coronary artery 70 % narrowed.");
            story.report(t, DocumentType.PRESCRIPTION, 45, "Medication list", "Aspirin 81 mg once a day", "Atorvastatin 40 mg once a day", "Metoprolol 50 mg twice a day");
            story.report(t, DocumentType.LAB_REPORT, 40, "Blood test results", "LDL cholesterol 96 mg/dL", "HbA1c 6.1 %", "Creatinine 1.1 mg/dL");
            story.inquire(t, "coronary-artery-bypass-surgery", "My cardiologist advises bypass surgery. My insurance covers only a small part of it. I had no heart attack so far and stopped smoking ten years ago.", null, LocalDate.now(clock).plusDays(35), "en");
        });
        story.forward(t, 32, "Both centres do this operation every week. We ask both for an opinion, so that you can compare.", SAMAVANI, HARBOURLINE);
        story.accept(t, 31, SAMAVANI, "dr-ananya-raghunath");
        story.accept(t, 30.5, HARBOURLINE, "dr-meenakshi-sundaram");
        story.consult(t, 22, SAMAVANI, "dr-ananya-raghunath", DemoStory.suitable("Three-vessel disease, good heart function.", "Bypass surgery with three grafts.", 8, 28, false));
        story.consult(t, 20, HARBOURLINE, "dr-meenakshi-sundaram", DemoStory.suitable("Bypass surgery is reasonable. Lung test before surgery.", "Bypass surgery, off-pump if possible.", 7, 25, true));
        story.quote(t, 12, SAMAVANI, "Coronary artery bypass surgery", 520_000, 8, 28);
        story.confirm(t, 10, SAMAVANI, "dr-ananya-raghunath");
        story.quote(t, 6, HARBOURLINE, "Coronary artery bypass surgery, off-pump", 465_000, 7, 25);
        story.draft(t, 1, SAMAVANI, "Coronary artery bypass surgery, shorter stay", 505_000, 7, 28);
        story.at(0.5, () -> invoices.create(story.coordinator(t), new InvoiceRequest(t.patientId, InvoiceType.CONSULTATION, null, LocalDate.now(clock).plusDays(14), "Two opinions by video call", BigDecimal.ZERO,
                List.of(new InvoiceItemRequest("Video consultation, Samavani Institute", 1, BigDecimal.valueOf(3_500)), new InvoiceItemRequest("Video consultation, Harbourline Heart Centre", 1, BigDecimal.valueOf(3_500))))));
        story.at(5, () -> quotations.confirm(story.desk(HARBOURLINE), t.quotations.get(HARBOURLINE)));
        conversation(t, 9, "What is the difference between the two hospitals?", "The comparison page shows both offers line by line. The second one becomes final as soon as the doctor confirms it.");
        story.at(0.3, () -> messages.send(t.me, t.patientId, "Thank you. Could I talk to Dr. Raghunath once more before I decide?"));
        story.settleDates(t);
    }

    /** Chooses a time for the video consultation. */
    private void layla() {
        DemoStory.Traveller t = story.register(16, "Layla Al Harbi", "SA", "ar", "Asia/Riyadh", LocalDate.of(1988, 5, 30), "+966 11 555 0120", "Reem Al Harbi", "Sister");
        story.verify(t, 15);
        story.at(14, () -> {
            story.report(t, DocumentType.MEDICAL_REPORT, 30, "Family doctor letter", "Body mass index 41.", "High blood pressure for four years.");
            story.report(t, DocumentType.LAB_REPORT, 20, "Blood test results", "HbA1c 6.4 %", "Vitamin D 18 ng/mL");
            story.inquire(t, "sleeve-gastrectomy", "I have tried several supervised diets in the last eight years. My doctor supports surgery. I take medicine for blood pressure and would like a female interpreter.", "Hyderabad", null, "ar");
        });
        story.forward(t, 10, "Deccan Arc has a team for weight surgery and Arabic interpreters.", DECCAN);
        story.accept(t, 8, DECCAN, "dr-vikram-nallapati");
        story.at(1, () -> {
            AuthUser doctor = story.doctor("dr-vikram-nallapati");
            consultations.propose(doctor, t.cases.get(DECCAN), new ProposeConsultationRequest(freeTimes(doctor, 3), "ar", true, "A female interpreter joins the call. Please have your medication list ready."));
        });
    }

    /** Two hospitals have a new case in their inbox. */
    private void hannah() {
        DemoStory.Traveller t = story.register(12, "Hannah Fraser", "AU", "en", "Australia/Melbourne", LocalDate.of(1990, 2, 11), "+61 3 5550 1234", "Lewis Fraser", "Partner");
        story.verify(t, 11);
        story.at(9, () -> {
            story.report(t, DocumentType.IMAGING_REPORT, 25, "MRI report left knee", "Complete tear of the anterior cruciate ligament.", "Small tear of the inner meniscus.");
            story.report(t, DocumentType.MEDICAL_REPORT, 22, "Sports physician letter", "Knee gives way during turns.", "No swelling at the moment.");
            story.inquire(t, "acl-reconstruction", "I tore a ligament in my left knee while skiing. The knee gives way when I turn. I would like to run again next season.", null, LocalDate.now(clock).plusDays(60), "en");
        });
        story.forward(t, 4, "Both hospitals repair ligaments with a short stay.", SAMAVANI, PALMGROVE);
        story.accept(t, 3, SAMAVANI, "dr-leela-venkataraman");
        AuthUser doctor = story.doctor("dr-leela-venkataraman");
        List<UUID> free = freeTimes(doctor, 2);
        UUID[] consultation = new UUID[1];
        story.at(1.4, () -> consultation[0] = consultations.propose(doctor, t.cases.get(SAMAVANI),
                new ProposeConsultationRequest(free, "en", false, "Please wear shorts, so that you can show the knee on camera.")).id());
        story.at(0.8, () -> consultations.selectSlot(t.me, consultation[0], free.getFirst()));
    }

    /** Has to send a readable passport photo and one more report. */
    private void omar() {
        DemoStory.Traveller t = story.register(9, "Omar Haddad", "AE", "en", "Asia/Dubai", LocalDate.of(1977, 1, 17), "+971 4 555 0119", "Rania Haddad", "Wife");
        story.at(8, () -> {
            story.uploadIdentity(t);
            story.report(t, DocumentType.MEDICAL_REPORT, 40, "Clinic letter", "Pain in the right leg for five months.", "Reflexes slightly reduced on the right.");
            story.inquire(t, "microdiscectomy", "A disc problem causes pain in my right leg, mostly when I sit. Painkillers help for a few hours only. I would like to know whether surgery is an option.", "Kochi", null, "en");
        });
        story.at(6, () -> {
            AuthUser c = story.coordinator(t);
            verifications.start(c, story.verificationOf(t));
            verifications.requestResubmission(c, story.verificationOf(t), new ResubmissionRequest("The photo page is cut off at the bottom. Please photograph the whole page in daylight.", List.of("Passport photo page, complete and in focus")));
            documents.review(c, t.documents.getFirst(), new DocumentReview(DocumentReviewStatus.REJECTED, "The second page of the letter is missing. Please scan both pages into one file."));
            inquiries.requestDocuments(c, t.inquiryId, new MissingDocumentsRequest(List.of("MRI report of the spine", "Blood test results"), "The hospital needs an MRI that is not older than six months."));
        });
    }

    /** Just arrived. Everything waits for the agency. */
    private void jonas() {
        DemoStory.Traveller t = story.register(2, "Jonas Keller", "DE", "de", "Europe/Berlin", LocalDate.of(1971, 8, 8), "+49 30 5550 1190", "Anke Keller", "Wife");
        story.at(1, () -> story.uploadIdentity(t));
        story.at(0.2, () -> {
            story.report(t, DocumentType.IMAGING_REPORT, 14, "Panoramic dental X-ray report", "Four teeth missing in the lower jaw.", "Bone height sufficient for implants.");
            story.inquire(t, "dental-implants", "I need four implants in the lower jaw. My dentist at home quoted a price I cannot afford. I am healthy and take no medicines.", "Jaipur", LocalDate.now(clock).plusDays(50), "de");
        });
    }

    /** One year of finished cases for the reports. */
    private void history() {
        List.of(
                new Past(331, "Grace Abernathy", "US", "en", "America/New_York", 1959, "coronary-artery-bypass-surgery", "Coronary artery bypass surgery", SAMAVANI, "dr-ananya-raghunath", 540_000, Ending.TREATED, 5),
                new Past(309, "Oliver Pemberton", "GB", "en", "Europe/London", 1966, "dental-implants", "Four dental implants", ROSESTONE, "dr-claire-rathore", 190_000, Ending.TREATED, 5),
                new Past(288, "Fatima Al Suwaidi", "AE", "ar", "Asia/Dubai", 1986, "ivf-cycle", "One IVF cycle", BANYAN, "dr-shalini-gokhale", 170_000, Ending.TREATED, 4),
                new Past(270, "Lucas Moreau", "FR", "fr", "Europe/Paris", 1957, "total-hip-replacement", "Total hip replacement", PALMGROVE, "dr-thomas-elavumkal", 360_000, Ending.DECLINED, 0),
                new Past(254, "Ingrid Vogel", "DE", "de", "Europe/Berlin", 1951, "cataract-surgery", "Cataract surgery, both eyes", ROSESTONE, "dr-karan-shekhawat", 90_000, Ending.TREATED, 5),
                new Past(239, "Nathan Brooks", "US", "en", "America/Denver", 1974, "spinal-fusion", "Spinal fusion", NORTHLIGHT, "dr-arvind-mehrotra", 520_000, Ending.CLOSED, 0),
                new Past(222, "Abdullah Al Qahtani", "SA", "ar", "Asia/Riyadh", 1968, "liver-transplant", "Living donor liver transplant", SAMAVANI, "dr-imran-qadri", 2_300_000, Ending.TREATED, 5),
                new Past(204, "Chloe Anderson", "AU", "en", "Australia/Sydney", 1982, "sleeve-gastrectomy", "Sleeve gastrectomy", DECCAN, "dr-vikram-nallapati", 390_000, Ending.TREATED, 4),
                new Past(189, "Samuel Okafor", "NG", "en", "Africa/Lagos", 1979, "microdiscectomy", "Microdiscectomy L5/S1", NORTHLIGHT, "dr-arvind-mehrotra", 260_000, Ending.TREATED, 5),
                new Past(175, "Emma Sinclair", "CA", "en", "America/Vancouver", 1963, "total-hip-replacement", "Total hip replacement", SAMAVANI, "dr-leela-venkataraman", 380_000, Ending.DECLINED, 0),
                new Past(150, "Mariam Al Balushi", "OM", "ar", "Asia/Muscat", 1975, "gallbladder-removal", "Keyhole gallbladder removal", DECCAN, "dr-vikram-nallapati", 130_000, Ending.TREATED, 4),
                new Past(132, "Patrick Donnelly", "IE", "en", "Europe/Dublin", 1955, "total-hip-replacement", "Total hip replacement", PALMGROVE, "dr-thomas-elavumkal", 350_000, Ending.TREATED, 5),
                new Past(118, "Rebecca Stone", "US", "en", "America/Los_Angeles", 1970, "full-mouth-rehabilitation", "Full mouth rehabilitation", ROSESTONE, "dr-claire-rathore", 420_000, Ending.TREATED, 4),
                new Past(99, "Khalid Al Mansoori", "AE", "ar", "Asia/Dubai", 1961, "coronary-angioplasty", "Angioplasty with two stents", HARBOURLINE, "dr-yusuf-kandahar", 280_000, Ending.TREATED, 5),
                new Past(86, "Julia Brandt", "DE", "de", "Europe/Berlin", 1993, "rhinoplasty", "Rhinoplasty", DECCAN, "dr-aisha-farooqui", 180_000, Ending.DECLINED, 0),
                new Past(78, "William Harper", "GB", "en", "Europe/London", 1956, "deep-brain-stimulation", "Deep brain stimulation", NORTHLIGHT, "dr-sabine-kulkarni", 1_600_000, Ending.TREATED, 5),
                new Past(63, "Amelie Laurent", "FR", "fr", "Europe/Paris", 1985, "ivf-cycle", "One IVF cycle", BANYAN, "dr-shalini-gokhale", 170_000, Ending.CLOSED, 0),
                new Past(58, "Joseph Kamau", "KE", "en", "Africa/Nairobi", 1972, "kidney-transplant", "Living donor kidney transplant", SAMAVANI, "dr-imran-qadri", 900_000, Ending.TREATED, 4)
        ).forEach(this::replay);
    }

    private void replay(Past p) {
        int d = p.daysAgo();
        DemoStory.Traveller t = story.register(d, p.name(), p.country(), p.language(), p.zone(), LocalDate.of(p.born(), 1 + d % 12, 1 + d % 27), "+00 0000 000" + d, "Family contact", "Family");
        story.verify(t, d - 1);
        story.at(d - 2.5, () -> {
            story.report(t, DocumentType.MEDICAL_REPORT, d + 12, "Specialist letter", "Recommendation: " + p.title() + ".", "General condition good.");
            story.report(t, DocumentType.LAB_REPORT, d + 5, "Blood test results", "Haemoglobin 13.8 g/dL", "Creatinine 0.9 mg/dL");
            story.inquire(t, p.treatment(), "My specialist at home recommended this treatment. I would like an opinion and a price from a hospital in India.", null, null, "en");
        });
        if (p.ending() == Ending.CLOSED) {
            story.at(d - 9, () -> inquiries.close(story.coordinator(t), t.inquiryId, "The patient found an appointment closer to home."));
            story.close(t, d - 9.1, JourneyStatus.CANCELLED, "The patient found an appointment closer to home.");
            story.finishTasks(t);
            return;
        }
        String city = jdbc.sql("SELECT city FROM hospitals WHERE slug = :s").param("s", p.hospital()).query(String.class).single();
        story.forward(t, d - 5, "This hospital has a specialised team for your treatment.", p.hospital());
        story.accept(t, d - 6, p.hospital(), p.doctor());
        story.consult(t, d - 11 - d % 4, p.hospital(), p.doctor(), DemoStory.suitable("Records reviewed. No reason against the treatment.", p.title() + " with standard preparation.", 4, 14, true));
        story.quote(t, d - 17, p.hospital(), p.title(), p.price(), 4, 14);
        story.confirm(t, d - 18, p.hospital(), p.doctor());
        if (p.ending() == Ending.DECLINED) {
            story.at(d - 23, () -> quotations.decline(t.me, t.quotations.get(p.hospital()), "I decided to have the treatment at home."));
            story.at(d - 24, () -> inquiries.close(story.coordinator(t), t.inquiryId, "The patient decided to have the treatment at home."));
            story.close(t, d - 24.1, JourneyStatus.CANCELLED, "The patient decided to have the treatment at home.");
        } else {
            story.acceptAndPay(t, d - 20, p.hospital());
            story.plan(t, d - 26, d - 40, d - 56, city, 1, ItineraryStatus.CONFIRMED, null);
            story.plan(t, d - 40, d - 40, d - 56, city, 1, ItineraryStatus.ARRIVED, null);
            story.treat(t, d - 42, d - 47, p.hospital());
            story.plan(t, d - 56, d - 40, d - 56, city, 1, ItineraryStatus.COMPLETED, null);
            story.at(Math.max(1, d - 70), () -> reviews.submit(t.me, new ReviewRequest(p.rating(), "Well looked after", "The coordinator answered every question and the plan was clear from the first call.", p.name().split(" ")[0], false)));
            story.close(t, Math.max(0.9, d - 72), JourneyStatus.COMPLETED, "The patient is back home and well.");
        }
        story.finishTasks(t);
    }

    /** Work for the agency that does not belong to one patient. */
    private void office() {
        story.at(1.2, () -> leads.submit(new LeadRequest(LeadType.CONSULTATION, "Sven Lindholm", "sven.lindholm@example.org", "+46 8 555 0131", "DE", "total-hip-replacement", "en",
                "My father needs a new hip and the waiting list is long. How soon could a doctor in India look at his X-rays?", true, null)));
        story.at(0.4, () -> leads.submit(new LeadRequest(LeadType.CONTACT, "Nadia Rahman", "nadia.rahman@example.org", null, "GB", null, "en",
                "Do you also help with the paperwork for travel insurance and for a companion visa?", true, null)));
        story.at(2, () -> packages.save(hospitalId(BANYAN), null, new PackageRequest("ivf-cycle", "IVF cycle with frozen transfer (demo)", "One stimulation cycle, embryo freezing and one later transfer.", BigDecimal.valueOf(210_000),
                BigDecimal.valueOf(260_000), 2, List.of("Consultations and scans", "Egg collection", "Embryo freezing for one year"), List.of("Medicines", "Donor programmes")), story.desk(BANYAN)));
        story.at(3, () -> hospitals.addAccreditation(hospitalId(PALMGROVE), new AccreditationRequest("Example quality seal (demo, not a real certificate)", "DEMO-0001", story.day(200), story.day(-500)), story.desk(PALMGROVE)));
        AuthUser julia = users.findByEmail("julia.brandt" + DemoAccounts.DOMAIN).map(u -> story.staff("julia.brandt")).orElseThrow();
        story.at(4, () -> dataRights.requestDeletion(julia, "I decided against the treatment. Please delete my documents."));
        AuthUser coordinator = story.staff("coordinator");
        story.at(1, () -> tasks.create(coordinator, new TaskRequest(null, null, TaskType.GENERAL, "Ask Rosestone for new package prices", "The published prices are older than six months", TaskPriority.NORMAL,
                clock.instant().plus(Duration.ofHours(20)))));
    }

    // --- helpers ----------------------------------------------------------------------------------------------------

    private void conversation(DemoStory.Traveller t, double daysAgo, String question, String answer) {
        story.at(daysAgo, () -> messages.send(t.me, t.patientId, question));
        story.at(daysAgo - 0.2, () -> {
            AuthUser c = story.coordinator(t);
            messages.read(c, t.patientId);
            messages.send(c, t.patientId, answer);
        });
        story.at(daysAgo - 0.4, () -> messages.read(t.me, t.patientId));
    }

    /** Published through the normal moderation, then marked as fictional for the website. */
    private void publishReview(DemoStory.Traveller t) {
        UUID id = jdbc.sql("SELECT id FROM reviews WHERE patient_id = :p").param("p", t.patientId).query(UUID.class).single();
        reviews.moderate(id, true, story.staff("admin"));
        jdbc.sql("UPDATE reviews SET is_demo = true WHERE id = :id").param("id", id).update();
    }

    /** Free times on different days, not before the day after tomorrow. */
    private List<UUID> freeTimes(AuthUser doctor, int count) {
        return jdbc.sql("""
                        SELECT id FROM (SELECT DISTINCT ON (starts_at::date) id, starts_at FROM consultation_slots WHERE doctor_id = :d AND status = 'AVAILABLE'
                            AND starts_at > now() + interval '30 hours' ORDER BY starts_at::date, starts_at) x ORDER BY starts_at LIMIT :n""")
                .param("d", doctor.doctorId()).param("n", count).query(UUID.class).list();
    }

    private UUID partner(String mailbox) {
        return story.staff(mailbox).travelPartnerId();
    }

    private UUID hospitalId(String slug) {
        return jdbc.sql("SELECT id FROM hospitals WHERE slug = :s").param("s", slug).query(UUID.class).single();
    }

    private UUID stay(String name) {
        return jdbc.sql("SELECT id FROM accommodations WHERE name = :n").param("n", name).query(UUID.class).single();
    }
}
