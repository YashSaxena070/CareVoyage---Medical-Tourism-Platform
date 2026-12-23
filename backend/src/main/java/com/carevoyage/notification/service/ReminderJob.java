package com.carevoyage.notification.service;

import com.carevoyage.common.job.JobLock;
import com.carevoyage.common.util.Zones;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.ZoneId;
import java.util.UUID;

/** Finds upcoming appointments, travel, tasks and follow-ups and reminds people once. */
@Component
@RequiredArgsConstructor
public class ReminderJob {
    private final JdbcClient jdbc;
    private final JobLock lock;
    private final UserRepository users;
    private final NotificationService notifications;

    @Scheduled(fixedDelayString = "PT1M", initialDelayString = "PT30S")
    public void run() {
        lock.runExclusive("reminders", () -> {
            consultations("reminder_day_sent_at", "24 hours", "3 hours");
            consultations("reminder_hour_sent_at", "1 hour", "0 minutes");
            transport();
            tasks();
            followUps();
        });
    }

    private void consultations(String column, String within, String notBefore) {
        jdbc.sql("""
                        UPDATE consultations c SET %s = now() FROM doctors d, patient_profiles pp
                        WHERE d.id = c.doctor_id AND pp.id = c.patient_id AND c.status = 'SCHEDULED' AND c.%s IS NULL
                          AND c.scheduled_start > now() + interval '%s' AND c.scheduled_start <= now() + interval '%s'
                        RETURNING c.scheduled_start, d.full_name, d.user_id AS doctor_user, pp.user_id AS patient_user"""
                        .formatted(column, column, notBefore, within))
                .query((rs, n) -> {
                    Instant start = rs.getTimestamp("scheduled_start").toInstant();
                    remind(rs.getObject("patient_user", UUID.class), start, rs.getString("full_name"), "/patient/consultations");
                    remind(rs.getObject("doctor_user", UUID.class), start, rs.getString("full_name"), "/doctor/consultations");
                    return start;
                }).list();
    }

    private void remind(UUID userId, Instant start, String doctor, String link) {
        if (userId != null) {
            User user = users.findById(userId).orElseThrow();
            notifications.notify(user, NotificationType.CONSULTATION_REMINDER, link, doctor, Zones.format(start, user.zone(), user.locale()));
        }
    }

    private void transport() {
        jdbc.sql("""
                        UPDATE transport_bookings t SET reminder_sent_at = now() FROM patient_profiles pp
                        WHERE pp.id = t.patient_id AND t.status = 'CONFIRMED' AND t.reminder_sent_at IS NULL
                          AND t.pickup_at > now() AND t.pickup_at <= now() + interval '24 hours'
                        RETURNING t.pickup_at, t.pickup_place, pp.user_id""")
                .query((rs, n) -> {
                    User user = users.findById(rs.getObject("user_id", UUID.class)).orElseThrow();
                    notifications.notify(user, NotificationType.TRAVEL_REMINDER, "/patient/travel", rs.getString("pickup_place"),
                            Zones.format(rs.getTimestamp("pickup_at").toInstant(), ZoneId.of("Asia/Kolkata"), user.locale()));
                    return n;
                }).list();
    }

    private void tasks() {
        jdbc.sql("""
                        UPDATE tasks SET reminder_sent_at = now() WHERE status IN ('OPEN', 'IN_PROGRESS') AND reminder_sent_at IS NULL
                          AND assignee_id IS NOT NULL AND due_at <= now() + interval '1 hour' RETURNING title, assignee_id""")
                .query((rs, n) -> {
                    notifications.notify(users.findById(rs.getObject("assignee_id", UUID.class)).orElseThrow(),
                            NotificationType.STAFF_TASK_REMINDER, "/coordinator/tasks", rs.getString("title"));
                    return n;
                }).list();
    }

    private void followUps() {
        jdbc.sql("""
                        UPDATE follow_ups f SET reminder_sent_at = now() FROM patient_profiles pp WHERE pp.id = f.patient_id
                          AND f.status = 'SCHEDULED' AND f.reminder_sent_at IS NULL AND f.due_at <= now() + interval '24 hours'
                        RETURNING f.title, pp.user_id""")
                .query((rs, n) -> {
                    notifications.notify(users.findById(rs.getObject("user_id", UUID.class)).orElseThrow(),
                            NotificationType.FOLLOW_UP_REMINDER, "/patient/follow-ups", rs.getString("title"));
                    return n;
                }).list();
    }
}
