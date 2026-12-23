package com.carevoyage.journeys;

import com.carevoyage.common.job.JobLock;
import com.carevoyage.consultation.service.ConsultationJob;
import com.carevoyage.inquiry.service.LeadRetentionJob;
import com.carevoyage.notification.service.NotificationDispatcher;
import com.carevoyage.notification.service.NotificationRetentionJob;
import com.carevoyage.notification.service.ReminderJob;
import com.carevoyage.payment.service.PaymentReconciliationJob;
import com.carevoyage.quotation.service.QuotationJob;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.Journey;
import com.carevoyage.support.Person;
import com.carevoyage.support.Story;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

/** What happens at night and every few minutes without anybody clicking. */
class JobsIT extends ApiTest {
    @Autowired
    ConsultationJob offers;
    @Autowired
    QuotationJob quotations;
    @Autowired
    ReminderJob reminders;
    @Autowired
    NotificationDispatcher dispatcher;
    @Autowired
    NotificationRetentionJob notifications;
    @Autowired
    LeadRetentionJob leads;
    @Autowired
    PaymentReconciliationJob payments;
    @Autowired
    JobLock lock;

    private long told(Story story, String type) {
        return count("SELECT count(*) FROM notifications n JOIN users u ON u.id = n.user_id WHERE u.email = ? AND n.notification_type = ? AND n.channel = 'IN_APP'", story.patient().email(), type);
    }

    @Test
    void anOfferNobodyAnsweredEndsWhenItsTimesHavePassed() {
        Story story = journey.story("Missed Offer").accepted();
        UUID slot = story.freeSlots(30).getFirst();
        UUID consultation = story.doctor().post("/doctor/cases/" + story.caseId() + "/propose-consultation", Map.of("slotIds", List.of(slot), "language", "en", "interpreterRequired", false)).expect(201).id("/id");
        offers.run();
        assertThat(text("SELECT status FROM consultations WHERE id = ?", consultation)).isEqualTo("PROPOSED");
        jdbc.sql("UPDATE consultation_slots SET starts_at = now() - interval '2 hours', ends_at = now() - interval '1 hour' WHERE id = ?").param(slot).update();
        offers.run();
        assertThat(text("SELECT status FROM consultations WHERE id = ?", consultation)).isEqualTo("CANCELLED");
        story.doctor().post("/doctor/cases/" + story.caseId() + "/propose-consultation", Map.of("slotIds", List.of(story.freeSlots(30).getFirst()), "language", "en", "interpreterRequired", false)).expect(201);
    }

    @Test
    void anUnansweredQuotationExpires() {
        Story story = journey.story("Late Answer").quoted();
        quotations.run();
        assertThat(text("SELECT status FROM quotations WHERE id = ?", story.quotationId())).isEqualTo("SENT");
        clock.advance(Duration.ofDays(46));
        quotations.run();
        assertThat(text("SELECT status FROM quotations WHERE id = ?", story.quotationId())).isEqualTo("EXPIRED");
        clock.reset();
        story.api().post("/patient/quotations/" + story.quotationId() + "/accept").expect(409);
    }

    @Test
    void remindersAreSentOnce() {
        Story story = journey.story("Reminded Person").scheduled();
        jdbc.sql("UPDATE consultations SET scheduled_start = now() + interval '20 hours', scheduled_end = now() + interval '21 hours' WHERE id = ?").param(story.consultationId()).update();
        reminders.run();
        reminders.run();
        assertThat(told(story, "CONSULTATION_REMINDER")).as("one day before").isOne();
        jdbc.sql("UPDATE consultations SET scheduled_start = now() + interval '40 minutes', scheduled_end = now() + interval '70 minutes' WHERE id = ?").param(story.consultationId()).update();
        reminders.run();
        reminders.run();
        assertThat(told(story, "CONSULTATION_REMINDER")).as("and one hour before").isEqualTo(2);
    }

    @Test
    void aOneTimeCodeOvertakesAFullQueue() {
        Person patient = journey.patient("Busy Morning");
        journey.mails(patient.email());
        jdbc.sql("""
                INSERT INTO notifications (id, user_id, recipient, channel, notification_type, title, body, status, next_attempt_at)
                SELECT gen_random_uuid(), u.id, 'queue@example.com', 'EMAIL', 'FOLLOW_UP_REMINDER', 'Reminder', 'Text', 'QUEUED', now() - interval '1 minute'
                FROM users u, generate_series(1, 50) WHERE u.email = ?""").param(patient.email()).update();
        patient.api().post("/auth/forgot-password", Map.of("email", patient.email())).expect(202);
        dispatcher.dispatch();
        assertThat(text("SELECT status FROM notifications WHERE recipient = ? AND notification_type = 'RESET_CODE'", patient.email())).isEqualTo("SENT");
        assertThat(count("SELECT count(*) FROM notifications WHERE recipient = 'queue@example.com' AND status = 'QUEUED'")).as("the others wait for their turn").isPositive();
        journey.mails(patient.email());
    }

    @Test
    void aPaymentNobodyFinishedIsClosedAfterADay() {
        Story story = journey.story("Abandoned Payment").chosen();
        String invoice = story.coordinator().get("/agency/invoices?patientId=" + story.patientId()).text("/items/0/id");
        story.coordinator().post("/agency/invoices/" + invoice + "/issue").ok();
        String payment = story.api().post("/patient/invoices/" + invoice + "/pay", Map.of("currency", "GBP")).ok().text("/paymentId");
        payments.run();
        assertThat(text("SELECT status FROM payments WHERE id = ?::uuid", payment)).isEqualTo("CREATED");
        clock.advance(Duration.ofHours(25));
        payments.run();
        assertThat(text("SELECT status FROM payments WHERE id = ?::uuid", payment)).isEqualTo("FAILED");
        clock.reset();
        story.api().post("/patient/invoices/" + invoice + "/pay", Map.of("currency", "GBP")).ok();
    }

    @Test
    void contactDetailsInTheHistoryAreRemovedAfterAMonth() {
        Person person = journey.patient("Old Messages");
        journey.mails(person.email());
        jdbc.sql("UPDATE notifications SET created_at = now() - interval '31 days' WHERE recipient = ?").param(person.email()).update();
        long before = count("SELECT count(*) FROM notifications WHERE recipient = ?", person.email());
        assertThat(before).isPositive();
        notifications.run();
        assertThat(count("SELECT count(*) FROM notifications WHERE recipient = ?", person.email())).isZero();
        jdbc.sql("UPDATE notifications SET created_at = now() - interval '25 months' WHERE user_id = (SELECT id FROM users WHERE email = ?)").param(person.email()).update();
        notifications.run();
        assertThat(count("SELECT count(*) FROM notifications n JOIN users u ON u.id = n.user_id WHERE u.email = ?", person.email())).isZero();
    }

    @Test
    void finishedQuestionsAreDeletedAfterAYear() {
        String done = Journey.address();
        String open = Journey.address();
        for (String email : List.of(done, open)) {
            journey.visitor().post("/public/leads", json("type", "CONTACT", "fullName", "Old Question", "email", email, "message", "A question from last year.", "preferredLanguage", "en", "privacyAccepted", true)).ok();
        }
        jdbc.sql("UPDATE leads SET status = CASE WHEN email = ? THEN 'CLOSED' ELSE status END, updated_at = now() - interval '13 months' WHERE email IN (?, ?)").params(done, done, open).update();
        leads.run();
        assertThat(count("SELECT count(*) FROM leads WHERE email = ?", done)).isZero();
        assertThat(count("SELECT count(*) FROM leads WHERE email = ?", open)).as("nobody answered it yet").isOne();
    }

    @Test
    void twoServersNeverRunTheSameJobAtTheSameTime() throws Exception {
        AtomicInteger runs = new AtomicInteger();
        CountDownLatch started = new CountDownLatch(1);
        CountDownLatch finish = new CountDownLatch(1);
        try (ExecutorService other = Executors.newSingleThreadExecutor()) {
            var first = other.submit(() -> lock.runExclusive("test-job", () -> {
                runs.incrementAndGet();
                started.countDown();
                try {
                    finish.await(20, TimeUnit.SECONDS);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            }));
            assertThat(started.await(10, TimeUnit.SECONDS)).isTrue();
            lock.runExclusive("test-job", runs::incrementAndGet);
            finish.countDown();
            first.get(20, TimeUnit.SECONDS);
        }
        assertThat(runs).hasValue(1);
        lock.runExclusive("test-job", runs::incrementAndGet);
        assertThat(runs).hasValue(2);
    }
}
