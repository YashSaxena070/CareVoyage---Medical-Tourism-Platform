package com.carevoyage.config;

import com.carevoyage.support.ApiTest;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Rules every table has to follow. A migration that breaks one of them fails here. */
class SchemaIT extends ApiTest {
    private static final Set<String> LINK_TABLES = Set.of("role_permissions", "hospital_specialties", "doctor_specialties", "inquiry_documents");

    @Test
    void theAgreedTablesExist() {
        assertThat(jdbc.sql("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'").query(String.class).list()).contains(
                "users", "roles", "permissions", "patient_profiles", "patient_journeys", "journey_history", "patient_consents", "identity_verifications", "hospitals", "hospital_accreditations", "doctors", "doctor_specialties",
                "treatments", "treatment_benchmarks", "treatment_inquiries", "inquiry_documents", "medical_documents", "consultations", "consultation_slots", "treatment_assessments", "quotations",
                "quotation_items", "coordinators", "patient_assignments", "tasks", "travel_bookings", "accommodations", "transport_bookings", "travel_itineraries", "payments", "invoices", "refunds",
                "patient_contacts", "airports", "payment_webhook_events", "notifications", "conversations", "follow_ups", "reviews", "audit_logs", "currency_rates", "countries", "system_settings");
    }

    @Test
    void keysAreUuids() {
        assertThat(jdbc.sql("""
                SELECT c.conrelid::regclass::text FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
                WHERE c.contype IN ('p', 'f') AND c.connamespace = 'public'::regnamespace AND a.atttypid <> 'uuid'::regtype AND c.conrelid::regclass::text <> 'flyway_schema_history'""")
                .query(String.class).list()).isEmpty();
    }

    @Test
    void everyTableKnowsWhenARowWasCreatedAndChanged() {
        List<String> without = jdbc.sql("""
                SELECT t.table_name FROM information_schema.tables t WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE' AND t.table_name <> 'flyway_schema_history'
                  AND (SELECT count(*) FROM information_schema.columns c WHERE c.table_schema = 'public' AND c.table_name = t.table_name AND c.column_name IN ('created_at', 'updated_at')) < 2""").query(String.class).list();
        // Links and audit entries are never changed after they were written
        assertThat(without).allMatch(table -> LINK_TABLES.contains(table) || table.equals("audit_logs"));
        assertThat(jdbc.sql("SELECT table_name FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'created_at'").query(String.class).list()).containsAll(LINK_TABLES).contains("audit_logs");
    }

    @Test
    void everyLinkBetweenRecordsHasAnIndex() {
        assertThat(jdbc.sql("""
                SELECT c.conrelid::regclass || '.' || a.attname FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
                WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace AND c.confrelid <> 'users'::regclass
                  AND NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid = c.conrelid AND i.indkey[0] = c.conkey[1])""").query(String.class).list()).isEmpty();
    }

    @Test
    void auditEntriesCannotBeChangedOrDeleted() {
        journey.staff("admin");
        assertThat(count("SELECT count(*) FROM audit_logs")).isPositive();
        assertThatThrownBy(() -> jdbc.sql("UPDATE audit_logs SET summary = 'nothing happened'").update()).isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> jdbc.sql("DELETE FROM audit_logs").update()).isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> jdbc.sql("TRUNCATE audit_logs").update()).isInstanceOf(DataAccessException.class);
    }

    @Test
    void cardDetailsHaveNoPlaceInTheDatabase() {
        assertThat(jdbc.sql("SELECT table_name || '.' || column_name FROM information_schema.columns WHERE table_schema = 'public' AND column_name ~ '(card|cvv|cvc|iban|account_number)'").query(String.class).list()).isEmpty();
    }

    @Test
    void demoRecordsAreMarkedAsFictional() {
        assertThat(count("SELECT count(*) FROM hospitals WHERE NOT is_demo")).isZero();
        assertThat(count("SELECT count(*) FROM doctors WHERE NOT is_demo")).isZero();
        assertThat(count("SELECT count(*) FROM treatment_benchmarks WHERE is_demo AND reliability <> 'ILLUSTRATIVE'")).as("demo prices never claim to be reliable").isZero();
        assertThat(count("SELECT count(*) FROM quotations")).as("no quotation is part of the seed data").isZero();
        assertThat(count("SELECT count(*) FROM hospital_accreditations WHERE status = 'VERIFIED'")).as("no accreditation is claimed").isZero();
    }
}
