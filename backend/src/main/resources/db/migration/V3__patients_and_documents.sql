-- Patient profiles, verification, consent and private documents
CREATE SEQUENCE patient_number_seq START 1001;
CREATE SEQUENCE inquiry_reference_seq START 1001;
CREATE SEQUENCE quotation_reference_seq START 1001;
CREATE SEQUENCE invoice_number_seq START 1001;
CREATE SEQUENCE payment_reference_seq START 1001;

CREATE TABLE patient_profiles (
    id                         uuid PRIMARY KEY,
    user_id                    uuid        NOT NULL UNIQUE REFERENCES users (id),
    patient_number             varchar(20) NOT NULL UNIQUE,
    country_id                 uuid        NOT NULL REFERENCES countries (id),
    date_of_birth              date        NOT NULL,
    city                       varchar(100),
    preferred_currency         varchar(3)  NOT NULL,
    emergency_contact_name     varchar(160) NOT NULL,
    emergency_contact_phone    varchar(32)  NOT NULL,
    emergency_contact_relation varchar(60)  NOT NULL,
    verification_status        varchar(30)  NOT NULL DEFAULT 'NOT_SUBMITTED' CHECK (verification_status IN
        ('NOT_SUBMITTED', 'PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'RESUBMISSION_REQUIRED')),
    journey_stage              varchar(30)  NOT NULL DEFAULT 'REGISTRATION' CHECK (journey_stage IN
        ('REGISTRATION', 'VERIFICATION', 'MEDICAL_REVIEW', 'CONSULTATION', 'QUOTATION', 'CONFIRMATION',
         'TRAVEL_PLANNING', 'ARRIVAL', 'TREATMENT', 'DISCHARGE', 'FOLLOW_UP')),
    created_at                 timestamptz  NOT NULL DEFAULT now(),
    updated_at                 timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_patients_country ON patient_profiles (country_id);
CREATE INDEX ix_patients_verification ON patient_profiles (verification_status);
CREATE INDEX ix_patients_stage ON patient_profiles (journey_stage);

CREATE TABLE journey_events (
    id         uuid PRIMARY KEY,
    patient_id uuid        NOT NULL REFERENCES patient_profiles (id) ON DELETE CASCADE,
    stage      varchar(30) NOT NULL,
    detail     varchar(300) NOT NULL,
    reached_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (patient_id, stage)
);

CREATE TABLE identity_verifications (
    id                        uuid PRIMARY KEY,
    patient_id                uuid        NOT NULL UNIQUE REFERENCES patient_profiles (id) ON DELETE CASCADE,
    status                    varchar(30) NOT NULL CHECK (status IN
        ('PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'RESUBMISSION_REQUIRED')),
    submitted_at              timestamptz NOT NULL,
    reviewer_id               uuid REFERENCES users (id),
    reviewed_at               timestamptz,
    rejection_reason          varchar(1000),
    resubmission_instructions varchar(1000),
    missing_documents         text[]      NOT NULL DEFAULT '{}',
    attempt                   integer     NOT NULL DEFAULT 1,
    created_at                timestamptz NOT NULL DEFAULT now(),
    updated_at                timestamptz NOT NULL DEFAULT now(),
    CHECK (status <> 'REJECTED' OR rejection_reason IS NOT NULL),
    CHECK (status <> 'RESUBMISSION_REQUIRED' OR resubmission_instructions IS NOT NULL)
);
CREATE INDEX ix_verifications_queue ON identity_verifications (status, submitted_at);

CREATE TABLE identity_verification_events (
    id              uuid PRIMARY KEY,
    verification_id uuid         NOT NULL REFERENCES identity_verifications (id) ON DELETE CASCADE,
    from_status     varchar(30),
    to_status       varchar(30)  NOT NULL,
    note            varchar(1000),
    actor_user_id   uuid REFERENCES users (id),
    created_at      timestamptz  NOT NULL DEFAULT now(),
    updated_at      timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_verification_events ON identity_verification_events (verification_id, created_at);

CREATE TABLE medical_documents (
    id                uuid PRIMARY KEY,
    patient_id        uuid         NOT NULL REFERENCES patient_profiles (id),
    uploaded_by       uuid         NOT NULL REFERENCES users (id),
    category          varchar(20)  NOT NULL CHECK (category IN ('IDENTITY', 'MEDICAL', 'DISCHARGE', 'TRAVEL')),
    document_type     varchar(40)  NOT NULL CHECK (document_type IN
        ('PASSPORT', 'NATIONAL_ID', 'MEDICAL_REPORT', 'PRESCRIPTION', 'LAB_REPORT', 'IMAGING_REPORT',
         'TREATMENT_RECORD', 'DISCHARGE_SUMMARY', 'VISA_DOCUMENT', 'OTHER')),
    original_filename varchar(255) NOT NULL,
    content_type      varchar(100) NOT NULL,
    size_bytes        bigint       NOT NULL CHECK (size_bytes > 0),
    sha256            varchar(64)  NOT NULL,
    storage_key       varchar(300) NOT NULL UNIQUE,
    scan_status       varchar(20)  NOT NULL CHECK (scan_status IN ('CLEAN', 'INFECTED', 'ERROR')),
    report_date       date,
    retention_until   timestamptz  NOT NULL,
    deleted_at        timestamptz,
    deleted_by        uuid REFERENCES users (id),
    purged_at         timestamptz,
    created_at        timestamptz  NOT NULL DEFAULT now(),
    updated_at        timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_documents_patient ON medical_documents (patient_id, category) WHERE deleted_at IS NULL;
CREATE INDEX ix_documents_retention ON medical_documents (retention_until) WHERE purged_at IS NULL;

-- Administrative extraction only. Never a diagnosis.
CREATE TABLE document_extractions (
    id              uuid PRIMARY KEY,
    document_id     uuid        NOT NULL REFERENCES medical_documents (id) ON DELETE CASCADE,
    status          varchar(20) NOT NULL CHECK (status IN ('COMPLETED', 'FAILED')),
    detected_type   varchar(40),
    result          text,
    engine          varchar(80),
    ai_generated    boolean     NOT NULL DEFAULT true,
    requested_by    uuid        NOT NULL REFERENCES users (id),
    error           varchar(400),
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_extractions_document ON document_extractions (document_id, created_at DESC);

CREATE TABLE data_requests (
    id           uuid PRIMARY KEY,
    patient_id   uuid        NOT NULL REFERENCES patient_profiles (id),
    request_type varchar(20) NOT NULL CHECK (request_type IN ('EXPORT', 'DELETION')),
    status       varchar(20) NOT NULL CHECK (status IN ('OPEN', 'COMPLETED', 'DECLINED')),
    note         varchar(1000),
    handled_by   uuid REFERENCES users (id),
    handled_at   timestamptz,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_data_requests_status ON data_requests (status, created_at);
