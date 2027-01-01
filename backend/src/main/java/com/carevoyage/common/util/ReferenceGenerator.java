package com.carevoyage.common.util;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDate;

/** Human-readable references backed by database sequences. */
@Component
@RequiredArgsConstructor
public class ReferenceGenerator {
    private final JdbcClient jdbc;
    private final Clock clock;

    public String patient() {
        return "CV-" + next("patient_number_seq");
    }

    /** The number of a patient's case, for example MED-2026-00001. */
    public String medicalCase() {
        return "MED-%d-%05d".formatted(LocalDate.now(clock).getYear(), next("journey_case_seq"));
    }

    public String inquiry() {
        return yearly("INQ", "inquiry_reference_seq");
    }

    public String quotation() {
        return yearly("QUO", "quotation_reference_seq");
    }

    public String invoice() {
        return yearly("INV", "invoice_number_seq");
    }

    public String payment() {
        return yearly("PAY", "payment_reference_seq");
    }

    private String yearly(String prefix, String sequence) {
        return prefix + "-" + LocalDate.now(clock).getYear() + "-" + next(sequence);
    }

    private long next(String sequence) {
        return jdbc.sql("SELECT nextval(CAST(:seq AS regclass))").param("seq", sequence).query(Long.class).single();
    }
}
