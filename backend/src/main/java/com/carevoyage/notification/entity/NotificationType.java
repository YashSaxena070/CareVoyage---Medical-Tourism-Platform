package com.carevoyage.notification.entity;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import static com.carevoyage.notification.entity.NotificationTopic.APPOINTMENTS;
import static com.carevoyage.notification.entity.NotificationTopic.CASE;
import static com.carevoyage.notification.entity.NotificationTopic.IMPORTANT;
import static com.carevoyage.notification.entity.NotificationTopic.MESSAGES;
import static com.carevoyage.notification.entity.NotificationTopic.PAYMENTS;
import static com.carevoyage.notification.entity.NotificationTopic.TRAVEL;
import static com.carevoyage.notification.entity.NotificationTopic.WORK;

/** Texts live in i18n/notifications*.properties. whatsapp marks updates worth a phone message. */
@Getter
@RequiredArgsConstructor
public enum NotificationType {
    EMAIL_CODE(IMPORTANT, false), RESET_CODE(IMPORTANT, false), STAFF_INVITATION(IMPORTANT, false), ACCOUNT_EXISTS(IMPORTANT, false), WELCOME(IMPORTANT, false), PASSWORD_CHANGED(IMPORTANT, false),
    VERIFICATION_RECEIVED(IMPORTANT, false), VERIFICATION_APPROVED(IMPORTANT, true), VERIFICATION_REJECTED(IMPORTANT, true), VERIFICATION_RESUBMIT(IMPORTANT, true),
    COORDINATOR_ASSIGNED(CASE, true), INQUIRY_RECEIVED(CASE, false), DOCUMENTS_REQUIRED(CASE, true), DOCUMENT_APPROVED(CASE, false), DOCUMENT_REJECTED(CASE, true), JOURNEY_STAGE_UPDATED(CASE, false), CONSENT_REQUESTED(CASE, true), INQUIRY_FORWARDED(CASE, false),
    HOSPITAL_DECLINED(CASE, false), CONSULTATION_PROPOSED(APPOINTMENTS, true), CONSULTATION_SCHEDULED(APPOINTMENTS, true), CONSULTATION_RESCHEDULED(APPOINTMENTS, true), CONSULTATION_REMINDER(APPOINTMENTS, true),
    CONSULTATION_CANCELLED(APPOINTMENTS, true), ASSESSMENT_READY(CASE, false), QUOTATION_RECEIVED(CASE, true), QUOTATION_CONFIRMED(CASE, false), QUOTATION_VALIDITY_CHANGED(CASE, false),
    ITINERARY_UPDATED(TRAVEL, true), BOOKING_UPDATED(TRAVEL, true), DRIVER_ASSIGNED(TRAVEL, true), TRAVEL_REMINDER(TRAVEL, true), INVOICE_ISSUED(PAYMENTS, false), PAYMENT_RECEIVED(PAYMENTS, true), PAYMENT_FAILED(PAYMENTS, true),
    REFUND_UPDATE(PAYMENTS, false), REFUND_DELAYED(PAYMENTS, false), FOLLOW_UP_SCHEDULED(APPOINTMENTS, false), FOLLOW_UP_REMINDER(APPOINTMENTS, true), DISCHARGE_READY(CASE, false), NEW_MESSAGE(MESSAGES, false),
    DELETION_COMPLETED(IMPORTANT, false), DELETION_DECLINED(IMPORTANT, false),
    STAFF_VERIFICATION_WAITING(WORK, false), STAFF_PATIENT_ASSIGNED(WORK, false), STAFF_INQUIRY_SUBMITTED(WORK, false), STAFF_CONSENT_GIVEN(WORK, false),
    STAFF_CASE_FORWARDED(WORK, false), STAFF_CASE_ANSWER(WORK, false), STAFF_SLOT_SELECTED(WORK, false), STAFF_QUOTATION_ANSWER(WORK, false),
    STAFF_QUOTATION_TO_CONFIRM(WORK, false), STAFF_TASK_ASSIGNED(WORK, false), STAFF_TASK_REMINDER(WORK, false), STAFF_TASK_ESCALATED(IMPORTANT, false), STAFF_BOOKING_ASSIGNED(WORK, false),
    STAFF_FOLLOW_UP_ATTENTION(IMPORTANT, false), STAFF_PATIENT_MESSAGE(MESSAGES, false), STAFF_PROFILE_DECISION(WORK, false), STAFF_LEAD(WORK, false),
    STAFF_TRAVEL_REQUEST(WORK, false), STAFF_APPROVAL_WAITING(WORK, false);

    private final NotificationTopic topic;
    private final boolean whatsapp;
}
