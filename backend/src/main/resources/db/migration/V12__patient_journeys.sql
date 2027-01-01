-- One journey per patient with its own case number. It replaces patient_profiles.journey_stage and journey_events, all entries move along.
CREATE SEQUENCE journey_case_seq START 1;

CREATE TABLE patient_journeys (
    id                      uuid PRIMARY KEY,
    case_id                 varchar(20) NOT NULL UNIQUE,
    patient_id              uuid        NOT NULL UNIQUE REFERENCES patient_profiles (id) ON DELETE CASCADE,
    assigned_coordinator_id uuid REFERENCES coordinators (id),
    current_stage           varchar(30) NOT NULL CHECK (current_stage IN
        ('REGISTRATION', 'IDENTITY_VERIFICATION', 'MEDICAL_DOCUMENT_COLLECTION', 'DOCUMENT_REVIEW', 'HOSPITAL_REFERRAL', 'DOCTOR_CONSULTATION',
         'TREATMENT_QUOTATION', 'QUOTATION_APPROVAL', 'PAYMENT', 'TRAVEL_PLANNING', 'ARRIVAL', 'HOSPITAL_ADMISSION', 'TREATMENT', 'DISCHARGE',
         'POST_TREATMENT_FOLLOWUP', 'COMPLETED')),
    journey_status          varchar(20) NOT NULL CHECK (journey_status IN ('PENDING', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CANCELLED')),
    stage_since             timestamptz NOT NULL,
    expected_arrival_date   date,
    expected_departure_date date,
    completion_date         date,
    created_at              timestamptz NOT NULL DEFAULT now(),
    updated_at              timestamptz NOT NULL DEFAULT now(),
    CHECK (expected_departure_date >= expected_arrival_date),
    CHECK ((journey_status = 'COMPLETED') = (completion_date IS NOT NULL)),
    CHECK ((journey_status = 'COMPLETED') = (current_stage = 'COMPLETED'))
);
CREATE INDEX ix_journeys_stage ON patient_journeys (current_stage, journey_status);
CREATE INDEX ix_journeys_coordinator ON patient_journeys (assigned_coordinator_id);

-- The old stages were named after what had just happened, the new ones after what is going on now
CREATE TEMPORARY TABLE stage_names (old_name varchar(30), new_name varchar(30)) ON COMMIT DROP;
INSERT INTO stage_names VALUES
    ('REGISTRATION', 'REGISTRATION'), ('VERIFICATION', 'IDENTITY_VERIFICATION'), ('MEDICAL_REVIEW', 'HOSPITAL_REFERRAL'), ('CONSULTATION', 'DOCTOR_CONSULTATION'),
    ('QUOTATION', 'QUOTATION_APPROVAL'), ('CONFIRMATION', 'PAYMENT'), ('TRAVEL_PLANNING', 'TRAVEL_PLANNING'), ('ARRIVAL', 'ARRIVAL'), ('TREATMENT', 'TREATMENT'),
    ('DISCHARGE', 'DISCHARGE'), ('FOLLOW_UP', 'POST_TREATMENT_FOLLOWUP');

INSERT INTO patient_journeys (id, case_id, patient_id, assigned_coordinator_id, current_stage, journey_status, stage_since, expected_arrival_date, expected_departure_date, created_at)
SELECT gen_random_uuid(), 'MED-' || to_char(p.created_at, 'YYYY') || '-' || lpad(nextval('journey_case_seq')::text, 5, '0'), p.id, a.coordinator_id, s.new_name,
       CASE WHEN p.journey_stage = 'REGISTRATION' THEN 'PENDING' ELSE 'IN_PROGRESS' END,
       COALESCE((SELECT max(e.reached_at) FROM journey_events e WHERE e.patient_id = p.id), p.created_at), t.arrival_date, t.departure_date, p.created_at
FROM (SELECT * FROM patient_profiles ORDER BY created_at, id) p JOIN stage_names s ON s.old_name = p.journey_stage
LEFT JOIN patient_assignments a ON a.patient_id = p.id AND a.ended_at IS NULL
LEFT JOIN travel_itineraries t ON t.patient_id = p.id;

-- Every change of a stage or status: from where, to where, by whom and why. Without a person, the platform moved the journey on its own.
ALTER TABLE journey_events RENAME TO journey_history;
ALTER TABLE journey_history RENAME COLUMN stage TO new_stage;
ALTER TABLE journey_history RENAME COLUMN detail TO update_reason;
ALTER TABLE journey_history RENAME COLUMN reached_at TO changed_at;
ALTER TABLE journey_history
    DROP CONSTRAINT journey_events_patient_id_stage_key,
    ADD COLUMN journey_id uuid REFERENCES patient_journeys (id) ON DELETE CASCADE,
    ADD COLUMN previous_stage varchar(30),
    ADD COLUMN journey_status varchar(20),
    ADD COLUMN updated_by uuid REFERENCES users (id);
UPDATE journey_history h SET new_stage = s.new_name FROM stage_names s WHERE s.old_name = h.new_stage;
UPDATE journey_history h SET journey_id = j.id, previous_stage = x.previous, journey_status = CASE WHEN h.new_stage = 'REGISTRATION' THEN 'PENDING' ELSE 'IN_PROGRESS' END
FROM (SELECT id, lag(new_stage) OVER (PARTITION BY patient_id ORDER BY changed_at, created_at) AS previous FROM journey_history) x, patient_journeys j
WHERE x.id = h.id AND j.patient_id = h.patient_id;
ALTER TABLE journey_history
    ALTER COLUMN journey_id SET NOT NULL,
    ALTER COLUMN journey_status SET NOT NULL,
    DROP COLUMN patient_id;
CREATE INDEX ix_journey_history_journey ON journey_history (journey_id, changed_at);

ALTER TABLE patient_profiles DROP COLUMN journey_stage;

-- The hospital reports the start of the treatment separately from the admission
ALTER TABLE inquiry_hospitals ADD COLUMN treatment_started_at timestamptz;

INSERT INTO system_settings (setting_key, value, value_type, description) VALUES
    ('journey.days.identity_verification', '3', 'NUMBER', 'Planned days for the identity check. A longer wait is marked for the coordinator. 0 switches the mark off'),
    ('journey.days.medical_document_collection', '10', 'NUMBER', 'Planned days until the patient has sent the medical documents'),
    ('journey.days.document_review', '3', 'NUMBER', 'Planned days for the review of the documents'),
    ('journey.days.hospital_referral', '5', 'NUMBER', 'Planned days until a hospital takes the case and offers consultation times'),
    ('journey.days.doctor_consultation', '10', 'NUMBER', 'Planned days from booking the consultation to the assessment'),
    ('journey.days.treatment_quotation', '4', 'NUMBER', 'Planned days until the hospital sends its quotation'),
    ('journey.days.quotation_approval', '14', 'NUMBER', 'Planned days for the decision of the patient'),
    ('journey.days.payment', '7', 'NUMBER', 'Planned days until the service fee is paid'),
    ('journey.days.travel_planning', '30', 'NUMBER', 'Planned days for visa, flights and stay'),
    ('journey.days.arrival', '3', 'NUMBER', 'Planned days from the arrival to the admission'),
    ('journey.days.hospital_admission', '2', 'NUMBER', 'Planned days from the admission to the start of the treatment'),
    ('journey.days.treatment', '14', 'NUMBER', 'Planned days in treatment. Only the hospital decides when it ends'),
    ('journey.days.discharge', '7', 'NUMBER', 'Planned days until the first follow-up is arranged'),
    ('journey.days.post_treatment_followup', '90', 'NUMBER', 'Planned days of follow-up before the journey is closed');
