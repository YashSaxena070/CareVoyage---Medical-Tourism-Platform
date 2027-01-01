package com.carevoyage.notification.entity;

import com.carevoyage.user.entity.RoleCode;

import java.util.List;

/** What a message is about. People can switch the emails of a topic off. */
public enum NotificationTopic {
    /** Codes, security and urgent messages always arrive by email. */
    IMPORTANT, CASE, APPOINTMENTS, PAYMENTS, TRAVEL, MESSAGES, WORK;

    public static List<NotificationTopic> choicesOf(RoleCode role) {
        return switch (role) {
            case PATIENT -> List.of(CASE, APPOINTMENTS, PAYMENTS, TRAVEL, MESSAGES);
            case DOCTOR -> List.of(APPOINTMENTS, WORK);
            case AGENCY_COORDINATOR, SUPER_ADMIN -> List.of(WORK, MESSAGES);
            case HOSPITAL_ADMIN, TRAVEL_PARTNER -> List.of(WORK);
        };
    }
}
