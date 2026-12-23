-- Inquiry, consent, consultation, assessment, quotation and follow-up
CREATE TABLE treatment_inquiries (
    id                    uuid PRIMARY KEY,
    reference             varchar(24)  NOT NULL UNIQUE,
    patient_id            uuid         NOT NULL REFERENCES patient_profiles (id),
    treatment_id          uuid         NOT NULL REFERENCES treatments (id),
    status                varchar(30)  NOT NULL CHECK (status IN
        ('SUBMITTED', 'DOCUMENTS_REQUIRED', 'AWAITING_CONSENT', 'READY_TO_FORWARD', 'WITH_HOSPITAL', 'CONSULTATION',
         'QUOTED', 'ACCEPTED', 'IN_TREATMENT', 'COMPLETED', 'CLOSED', 'CANCELLED')),
    medical_history       text         NOT NULL,
    preferred_hospital_id uuid REFERENCES hospitals (id),
    preferred_city        varchar(80),
    preferred_date        date,
    preferred_language    varchar(8)   NOT NULL DEFAULT 'en',
    missing_documents     text[]       NOT NULL DEFAULT '{}',
    agency_message        varchar(1000),
    closed_reason         varchar(500),
    first_consultation_at timestamptz,
    created_at            timestamptz  NOT NULL DEFAULT now(),
    updated_at            timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_inquiries_patient ON treatment_inquiries (patient_id, created_at DESC);
CREATE INDEX ix_inquiries_status ON treatment_inquiries (status, created_at);
CREATE INDEX ix_inquiries_treatment ON treatment_inquiries (treatment_id);

CREATE TABLE inquiry_documents (
    inquiry_id  uuid NOT NULL REFERENCES treatment_inquiries (id) ON DELETE CASCADE,
    document_id uuid NOT NULL REFERENCES medical_documents (id) ON DELETE CASCADE,
    PRIMARY KEY (inquiry_id, document_id)
);
CREATE INDEX ix_inquiry_documents_document ON inquiry_documents (document_id);

-- One row per hospital an inquiry is proposed to, so several hospitals can quote
CREATE TABLE inquiry_hospitals (
    id             uuid PRIMARY KEY,
    inquiry_id     uuid        NOT NULL REFERENCES treatment_inquiries (id) ON DELETE CASCADE,
    hospital_id    uuid        NOT NULL REFERENCES hospitals (id),
    doctor_id      uuid REFERENCES doctors (id),
    status         varchar(30) NOT NULL CHECK (status IN
        ('PROPOSED', 'CONSENTED', 'FORWARDED', 'ACCEPTED', 'DECLINED', 'CONSULTATION_PROPOSED',
         'CONSULTATION_SCHEDULED', 'CONSULTED', 'QUOTED', 'SELECTED', 'NOT_SELECTED', 'ADMITTED', 'DISCHARGED', 'WITHDRAWN')),
    proposed_by    uuid REFERENCES users (id),
    forwarded_by   uuid REFERENCES users (id),
    forwarded_at   timestamptz,
    responded_at   timestamptz,
    decline_reason varchar(600),
    admitted_at    timestamptz,
    discharged_at  timestamptz,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now(),
    UNIQUE (inquiry_id, hospital_id)
);
CREATE INDEX ix_inquiry_hospitals_hospital ON inquiry_hospitals (hospital_id, status);
CREATE INDEX ix_inquiry_hospitals_doctor ON inquiry_hospitals (doctor_id);

CREATE TABLE patient_consents (
    id             uuid PRIMARY KEY,
    patient_id     uuid          NOT NULL REFERENCES patient_profiles (id) ON DELETE CASCADE,
    consent_type   varchar(30)   NOT NULL CHECK (consent_type IN
        ('TERMS', 'PRIVACY', 'MEDICAL_DATA_SHARING', 'AI_PROCESSING', 'WHATSAPP')),
    hospital_id    uuid REFERENCES hospitals (id),
    inquiry_id     uuid REFERENCES treatment_inquiries (id),
    policy_version varchar(20)   NOT NULL,
    statement      varchar(1000) NOT NULL,
    granted_at     timestamptz   NOT NULL,
    revoked_at     timestamptz,
    ip_address     varchar(64),
    user_agent     varchar(300),
    created_at     timestamptz   NOT NULL DEFAULT now(),
    updated_at     timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT ck_sharing_scope CHECK (
        consent_type <> 'MEDICAL_DATA_SHARING' OR (hospital_id IS NOT NULL AND inquiry_id IS NOT NULL))
);
CREATE INDEX ix_consents_patient ON patient_consents (patient_id, consent_type);
CREATE INDEX ix_consents_scope ON patient_consents (inquiry_id, hospital_id) WHERE revoked_at IS NULL;

CREATE TABLE consultations (
    id                   uuid PRIMARY KEY,
    inquiry_id           uuid           NOT NULL REFERENCES treatment_inquiries (id),
    case_id              uuid           NOT NULL REFERENCES inquiry_hospitals (id),
    patient_id           uuid           NOT NULL REFERENCES patient_profiles (id),
    hospital_id          uuid           NOT NULL REFERENCES hospitals (id),
    doctor_id            uuid           NOT NULL REFERENCES doctors (id),
    status               varchar(20)    NOT NULL CHECK (status IN
        ('PROPOSED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW')),
    language             varchar(8)     NOT NULL DEFAULT 'en',
    interpreter_required boolean        NOT NULL DEFAULT false,
    note_to_patient      varchar(600),
    fee_inr              numeric(14, 2) NOT NULL DEFAULT 0 CHECK (fee_inr >= 0),
    scheduled_start      timestamptz,
    scheduled_end        timestamptz,
    meeting_provider     varchar(40),
    meeting_url          text,
    started_at           timestamptz,
    completed_at         timestamptz,
    cancel_reason        varchar(500),
    reminder_day_sent_at  timestamptz,
    reminder_hour_sent_at timestamptz,
    created_at           timestamptz    NOT NULL DEFAULT now(),
    updated_at           timestamptz    NOT NULL DEFAULT now(),
    CHECK (status NOT IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED') OR scheduled_start IS NOT NULL)
);
CREATE INDEX ix_consultations_patient ON consultations (patient_id, scheduled_start);
CREATE INDEX ix_consultations_doctor ON consultations (doctor_id, status, scheduled_start);
CREATE INDEX ix_consultations_hospital ON consultations (hospital_id, status);
CREATE INDEX ix_consultations_upcoming ON consultations (scheduled_start) WHERE status = 'SCHEDULED';

CREATE TABLE consultation_slots (
    id              uuid PRIMARY KEY,
    doctor_id       uuid        NOT NULL REFERENCES doctors (id) ON DELETE CASCADE,
    consultation_id uuid REFERENCES consultations (id) ON DELETE SET NULL,
    starts_at       timestamptz NOT NULL,
    ends_at         timestamptz NOT NULL,
    status          varchar(20) NOT NULL CHECK (status IN ('AVAILABLE', 'OFFERED', 'BOOKED', 'CANCELLED')),
    created_by      uuid REFERENCES users (id),
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    CHECK (ends_at > starts_at),
    CONSTRAINT ex_slots_no_overlap EXCLUDE USING gist (
        doctor_id WITH =, tstzrange(starts_at, ends_at) WITH &&) WHERE (status <> 'CANCELLED')
);
CREATE INDEX ix_slots_doctor ON consultation_slots (doctor_id, status, starts_at);
CREATE INDEX ix_slots_consultation ON consultation_slots (consultation_id);

CREATE TABLE treatment_assessments (
    id                     uuid PRIMARY KEY,
    consultation_id        uuid        NOT NULL UNIQUE REFERENCES consultations (id),
    inquiry_id             uuid        NOT NULL REFERENCES treatment_inquiries (id),
    patient_id             uuid        NOT NULL REFERENCES patient_profiles (id),
    doctor_id              uuid        NOT NULL REFERENCES doctors (id),
    outcome                varchar(30) NOT NULL CHECK (outcome IN
        ('SUITABLE', 'FURTHER_TESTS_REQUIRED', 'NOT_SUITABLE')),
    clinical_summary       text        NOT NULL,
    proposed_plan          text        NOT NULL,
    required_tests         text,
    follow_up_instructions text,
    estimated_stay_days    integer CHECK (estimated_stay_days >= 0),
    estimated_recovery_days integer CHECK (estimated_recovery_days >= 0),
    tourism_clearance      boolean     NOT NULL DEFAULT false,
    issued_at              timestamptz NOT NULL,
    created_at             timestamptz NOT NULL DEFAULT now(),
    updated_at             timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_assessments_inquiry ON treatment_assessments (inquiry_id);

CREATE TABLE quotations (
    id                        uuid PRIMARY KEY,
    reference                 varchar(24)    NOT NULL UNIQUE,
    case_id                   uuid           NOT NULL REFERENCES inquiry_hospitals (id),
    inquiry_id                uuid           NOT NULL REFERENCES treatment_inquiries (id),
    patient_id                uuid           NOT NULL REFERENCES patient_profiles (id),
    hospital_id               uuid           NOT NULL REFERENCES hospitals (id),
    doctor_id                 uuid REFERENCES doctors (id),
    created_by                uuid           NOT NULL REFERENCES users (id),
    status                    varchar(20)    NOT NULL CHECK (status IN
        ('DRAFT', 'SENT', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'WITHDRAWN')),
    title                     varchar(200)   NOT NULL,
    total_inr                 numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total_inr >= 0),
    estimated_stay_days       integer        NOT NULL CHECK (estimated_stay_days >= 0),
    estimated_recovery_days   integer        NOT NULL CHECK (estimated_recovery_days >= 0),
    exclusions                text[]         NOT NULL DEFAULT '{}',
    terms                     text           NOT NULL,
    valid_until               date           NOT NULL,
    hospital_confirmed_at     timestamptz,
    hospital_confirmed_by     uuid REFERENCES users (id),
    doctor_confirmed_at       timestamptz,
    doctor_confirmed_by       uuid REFERENCES users (id),
    display_currency          varchar(3),
    exchange_rate             numeric(20, 10),
    exchange_rate_provider    varchar(80),
    exchange_rate_at          timestamptz,
    sent_at                   timestamptz,
    responded_at              timestamptz,
    response_note             varchar(600),
    created_at                timestamptz    NOT NULL DEFAULT now(),
    updated_at                timestamptz    NOT NULL DEFAULT now(),
    CONSTRAINT ck_quotation_rate_snapshot CHECK (status = 'DRAFT' OR (exchange_rate IS NOT NULL
        AND exchange_rate_provider IS NOT NULL AND exchange_rate_at IS NOT NULL AND display_currency IS NOT NULL))
);
CREATE INDEX ix_quotations_patient ON quotations (patient_id, status);
CREATE INDEX ix_quotations_hospital ON quotations (hospital_id, status);
CREATE INDEX ix_quotations_inquiry ON quotations (inquiry_id);

CREATE TABLE quotation_items (
    id              uuid PRIMARY KEY,
    quotation_id    uuid           NOT NULL REFERENCES quotations (id) ON DELETE CASCADE,
    category        varchar(30)    NOT NULL CHECK (category IN
        ('CONSULTATION', 'HOSPITAL_CHARGES', 'PROCEDURE', 'DOCTOR_FEES', 'ROOM', 'MEDICATION', 'DIAGNOSTICS', 'ADDITIONAL')),
    description     varchar(300)   NOT NULL,
    quantity        integer        NOT NULL CHECK (quantity > 0),
    unit_amount_inr numeric(14, 2) NOT NULL CHECK (unit_amount_inr >= 0),
    amount_inr      numeric(14, 2) NOT NULL CHECK (amount_inr >= 0),
    estimate        boolean        NOT NULL DEFAULT false,
    sort_order      integer        NOT NULL DEFAULT 0,
    created_at      timestamptz    NOT NULL DEFAULT now(),
    updated_at      timestamptz    NOT NULL DEFAULT now(),
    CHECK (amount_inr = unit_amount_inr * quantity)
);
CREATE INDEX ix_quotation_items ON quotation_items (quotation_id, sort_order);

CREATE TABLE follow_ups (
    id               uuid PRIMARY KEY,
    patient_id       uuid         NOT NULL REFERENCES patient_profiles (id),
    inquiry_id       uuid REFERENCES treatment_inquiries (id),
    doctor_id        uuid REFERENCES doctors (id),
    created_by       uuid         NOT NULL REFERENCES users (id),
    title            varchar(200) NOT NULL,
    instructions     text         NOT NULL,
    due_at           timestamptz  NOT NULL,
    status           varchar(20)  NOT NULL CHECK (status IN ('SCHEDULED', 'RESPONDED', 'COMPLETED', 'CANCELLED')),
    patient_response text,
    responded_at     timestamptz,
    needs_attention  boolean      NOT NULL DEFAULT false,
    reminder_sent_at timestamptz,
    completed_at     timestamptz,
    created_at       timestamptz  NOT NULL DEFAULT now(),
    updated_at       timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_follow_ups_patient ON follow_ups (patient_id, due_at);
CREATE INDEX ix_follow_ups_due ON follow_ups (due_at) WHERE status = 'SCHEDULED';

CREATE TABLE reviews (
    id              uuid PRIMARY KEY,
    patient_id      uuid REFERENCES patient_profiles (id),
    hospital_id     uuid REFERENCES hospitals (id),
    treatment_id    uuid REFERENCES treatments (id),
    country_id      uuid         NOT NULL REFERENCES countries (id),
    display_name    varchar(120) NOT NULL,
    rating          integer      NOT NULL CHECK (rating BETWEEN 1 AND 5),
    title           varchar(200) NOT NULL,
    body            text         NOT NULL,
    publish_consent boolean      NOT NULL,
    status          varchar(20)  NOT NULL CHECK (status IN ('PENDING', 'PUBLISHED', 'REJECTED')),
    moderated_by    uuid REFERENCES users (id),
    moderated_at    timestamptz,
    is_demo         boolean      NOT NULL DEFAULT false,
    created_at      timestamptz  NOT NULL DEFAULT now(),
    updated_at      timestamptz  NOT NULL DEFAULT now(),
    CHECK (status <> 'PUBLISHED' OR publish_consent)
);
CREATE INDEX ix_reviews_status ON reviews (status, created_at DESC);

CREATE TABLE leads (
    id                 uuid PRIMARY KEY,
    lead_type          varchar(20)  NOT NULL CHECK (lead_type IN ('CONTACT', 'CONSULTATION')),
    full_name          varchar(160) NOT NULL,
    email              varchar(254) NOT NULL,
    phone              varchar(32),
    country_id         uuid REFERENCES countries (id),
    treatment_id       uuid REFERENCES treatments (id),
    preferred_language varchar(8)   NOT NULL DEFAULT 'en',
    message            varchar(2000) NOT NULL,
    status             varchar(20)  NOT NULL CHECK (status IN ('NEW', 'CONTACTED', 'CONVERTED', 'CLOSED')),
    handled_by         uuid REFERENCES users (id),
    staff_note         varchar(1000),
    created_at         timestamptz  NOT NULL DEFAULT now(),
    updated_at         timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_leads_status ON leads (status, created_at DESC);
