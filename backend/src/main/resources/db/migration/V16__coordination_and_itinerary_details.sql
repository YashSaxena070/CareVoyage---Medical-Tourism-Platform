-- Urgent operational problems go to the administrators
ALTER TABLE tasks
    DROP CONSTRAINT tasks_priority_check,
    ADD CONSTRAINT tasks_priority_check CHECK (priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
    ADD COLUMN escalated_at timestamptz,
    ADD COLUMN escalation_reason varchar(500),
    ADD CONSTRAINT tasks_escalation_check CHECK (escalated_at IS NULL OR escalation_reason IS NOT NULL);
CREATE INDEX ix_tasks_escalated ON tasks (escalated_at) WHERE status IN ('OPEN', 'IN_PROGRESS');

-- Calls, visits and messages outside the platform. The summary is encrypted like the internal notes.
CREATE TABLE patient_contacts (
    id           uuid PRIMARY KEY,
    patient_id   uuid        NOT NULL REFERENCES patient_profiles (id) ON DELETE CASCADE,
    author_id    uuid        NOT NULL REFERENCES users (id),
    channel      varchar(20) NOT NULL CHECK (channel IN ('PHONE', 'VIDEO', 'EMAIL', 'WHATSAPP', 'IN_PERSON')),
    from_patient boolean     NOT NULL,
    summary      text        NOT NULL,
    contacted_at timestamptz NOT NULL,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_patient_contacts ON patient_contacts (patient_id, contacted_at);

-- The airline is provider_name, the airports are from_place and to_place
ALTER TABLE travel_bookings
    ADD COLUMN flight_number varchar(20),
    ADD COLUMN document_id uuid REFERENCES medical_documents (id) ON DELETE SET NULL;
CREATE INDEX ix_travel_bookings_document ON travel_bookings (document_id);
ALTER TABLE accommodation_bookings ADD COLUMN room_type varchar(60);
