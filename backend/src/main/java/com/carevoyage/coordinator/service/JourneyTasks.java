package com.carevoyage.coordinator.service;

import com.carevoyage.coordinator.entity.TaskPriority;
import com.carevoyage.coordinator.entity.TaskType;
import com.carevoyage.payment.entity.InvoiceType;
import com.carevoyage.payment.service.InvoiceDraftFinished;
import com.carevoyage.quotation.service.QuotationAccepted;
import com.carevoyage.travel.service.JourneyPlanned;

import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.time.Duration;

/** Turns decisions of the patient into work for the coordinator and closes that work once it is done. */
@Component
@RequiredArgsConstructor
public class JourneyTasks {
    private static final String PLAN = "PLAN_JOURNEY";
    private static final String FEE = "ISSUE_SERVICE_FEE";

    private final TaskService tasks;

    @EventListener
    public void onQuotationAccepted(QuotationAccepted event) {
        tasks.createForCareTeam(event.patientId(), PLAN, TaskType.TRAVEL, TaskPriority.HIGH, "Plan the journey", "The patient accepted " + event.reference()
                + ". Agree on travel dates, visa papers, stay and airport pickup.", Duration.ofDays(2));
        tasks.createForCareTeam(event.patientId(), FEE, TaskType.GENERAL, TaskPriority.NORMAL, "Check and issue the service fee invoice",
                "A draft invoice for the agency service fee was prepared from " + event.reference() + ".", Duration.ofDays(1));
    }

    @EventListener
    public void onInvoiceDraftFinished(InvoiceDraftFinished event) {
        if (event.type() == InvoiceType.AGENCY_SERVICE) {
            tasks.completeForCareTeam(event.patientId(), FEE);
        }
    }

    @EventListener
    public void onJourneyPlanned(JourneyPlanned event) {
        tasks.completeForCareTeam(event.patientId(), PLAN);
    }
}
