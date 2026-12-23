-- Countries, currencies, treatments, hospitals, doctors and price benchmarks
CREATE TABLE countries (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    iso_code         varchar(2)  NOT NULL UNIQUE,
    name             varchar(80) NOT NULL,
    currency_code    varchar(3)  NOT NULL,
    default_language varchar(8)  NOT NULL DEFAULT 'en',
    phone_code       varchar(8)  NOT NULL,
    time_zone        varchar(64) NOT NULL,
    source_market    boolean     NOT NULL DEFAULT false,
    active           boolean     NOT NULL DEFAULT true,
    sort_order       integer     NOT NULL DEFAULT 100,
    created_at       timestamptz NOT NULL DEFAULT now(),
    updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE currency_rates (
    id             uuid PRIMARY KEY,
    base_currency  varchar(3)     NOT NULL DEFAULT 'INR' CHECK (base_currency = 'INR'),
    quote_currency varchar(3)     NOT NULL,
    rate           numeric(20, 10) NOT NULL CHECK (rate > 0),
    provider       varchar(80)    NOT NULL,
    fetched_at     timestamptz    NOT NULL,
    created_at     timestamptz    NOT NULL DEFAULT now(),
    updated_at     timestamptz    NOT NULL DEFAULT now()
);
CREATE INDEX ix_currency_rates_latest ON currency_rates (quote_currency, fetched_at DESC);

CREATE TABLE specialties (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug        varchar(80)  NOT NULL UNIQUE,
    name        varchar(100) NOT NULL,
    description text         NOT NULL,
    sort_order  integer      NOT NULL DEFAULT 100,
    created_at  timestamptz  NOT NULL DEFAULT now(),
    updated_at  timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE treatments (
    id                     uuid PRIMARY KEY,
    specialty_id           uuid         NOT NULL REFERENCES specialties (id),
    slug                   varchar(120) NOT NULL UNIQUE,
    name                   varchar(160) NOT NULL,
    summary                varchar(400) NOT NULL,
    description            text         NOT NULL,
    process_steps          jsonb        NOT NULL DEFAULT '[]',
    procedure_duration     varchar(80)  NOT NULL,
    hospital_stay_min_days integer      NOT NULL CHECK (hospital_stay_min_days >= 0),
    hospital_stay_max_days integer      NOT NULL,
    india_stay_min_days    integer      NOT NULL CHECK (india_stay_min_days >= 0),
    india_stay_max_days    integer      NOT NULL,
    included_services      text[]       NOT NULL DEFAULT '{}',
    excluded_services      text[]       NOT NULL DEFAULT '{}',
    additional_expenses    text[]       NOT NULL DEFAULT '{}',
    medical_disclaimer     text         NOT NULL,
    popular                boolean      NOT NULL DEFAULT false,
    published              boolean      NOT NULL DEFAULT true,
    search_vector          tsvector GENERATED ALWAYS AS (
        setweight(to_tsvector('english', name), 'A') ||
        setweight(to_tsvector('english', summary), 'B') ||
        setweight(to_tsvector('english', description), 'C')) STORED,
    created_at             timestamptz  NOT NULL DEFAULT now(),
    updated_at             timestamptz  NOT NULL DEFAULT now(),
    CHECK (hospital_stay_max_days >= hospital_stay_min_days),
    CHECK (india_stay_max_days >= india_stay_min_days)
);
CREATE INDEX ix_treatments_specialty ON treatments (specialty_id, published);
CREATE INDEX ix_treatments_search ON treatments USING gin (search_vector);

-- What a treatment typically costs in a country. Never a quotation.
CREATE TABLE treatment_benchmarks (
    id               uuid PRIMARY KEY,
    treatment_id     uuid           NOT NULL REFERENCES treatments (id) ON DELETE CASCADE,
    country_id       uuid           NOT NULL REFERENCES countries (id),
    amount_min       numeric(14, 2) NOT NULL CHECK (amount_min > 0),
    amount_max       numeric(14, 2) NOT NULL,
    currency_code    varchar(3)     NOT NULL,
    source_name      varchar(200),
    source_url       varchar(500),
    reliability      varchar(20)    NOT NULL CHECK (reliability IN ('ILLUSTRATIVE', 'LOW', 'MEDIUM', 'HIGH')),
    last_verified_on date,
    notes            varchar(500),
    is_demo          boolean        NOT NULL DEFAULT false,
    created_at       timestamptz    NOT NULL DEFAULT now(),
    updated_at       timestamptz    NOT NULL DEFAULT now(),
    UNIQUE (treatment_id, country_id),
    CHECK (amount_max >= amount_min),
    CONSTRAINT ck_benchmark_evidence CHECK (
        reliability = 'ILLUSTRATIVE' OR (source_name IS NOT NULL AND last_verified_on IS NOT NULL))
);
CREATE INDEX ix_benchmarks_country ON treatment_benchmarks (country_id);

CREATE TABLE travel_cost_estimates (
    id               uuid PRIMARY KEY,
    country_id       uuid           NOT NULL UNIQUE REFERENCES countries (id),
    flight_min_inr   numeric(14, 2) NOT NULL CHECK (flight_min_inr >= 0),
    flight_max_inr   numeric(14, 2) NOT NULL,
    visa_inr         numeric(14, 2) NOT NULL CHECK (visa_inr >= 0),
    stay_night_min_inr numeric(14, 2) NOT NULL CHECK (stay_night_min_inr >= 0),
    stay_night_max_inr numeric(14, 2) NOT NULL,
    source_name      varchar(200)   NOT NULL,
    reliability      varchar(20)    NOT NULL CHECK (reliability IN ('ILLUSTRATIVE', 'LOW', 'MEDIUM', 'HIGH')),
    last_verified_on date,
    is_demo          boolean        NOT NULL DEFAULT false,
    created_at       timestamptz    NOT NULL DEFAULT now(),
    updated_at       timestamptz    NOT NULL DEFAULT now(),
    CHECK (flight_max_inr >= flight_min_inr),
    CHECK (stay_night_max_inr >= stay_night_min_inr)
);

CREATE TABLE hospitals (
    id                 uuid PRIMARY KEY,
    slug               varchar(140) NOT NULL UNIQUE,
    name               varchar(180) NOT NULL,
    city               varchar(80)  NOT NULL,
    state              varchar(80)  NOT NULL,
    address            varchar(300) NOT NULL,
    summary            varchar(400) NOT NULL,
    description        text         NOT NULL,
    contact_email      varchar(254) NOT NULL,
    contact_phone      varchar(32)  NOT NULL,
    website            varchar(300),
    established_year   integer CHECK (established_year BETWEEN 1800 AND 2100),
    bed_count          integer CHECK (bed_count > 0),
    nearest_airport    varchar(120),
    airport_distance_km integer CHECK (airport_distance_km >= 0),
    facilities         text[]       NOT NULL DEFAULT '{}',
    languages          text[]       NOT NULL DEFAULT '{}',
    status             varchar(20)  NOT NULL CHECK (status IN ('DRAFT', 'PENDING_REVIEW', 'VERIFIED', 'REJECTED', 'SUSPENDED')),
    status_reason      varchar(500),
    verified_at        timestamptz,
    verified_by        uuid REFERENCES users (id),
    featured           boolean      NOT NULL DEFAULT false,
    is_demo            boolean      NOT NULL DEFAULT false,
    search_vector      tsvector GENERATED ALWAYS AS (
        setweight(to_tsvector('english', name), 'A') ||
        setweight(to_tsvector('english', city || ' ' || state), 'A') ||
        setweight(to_tsvector('english', summary), 'B') ||
        setweight(to_tsvector('english', description), 'C')) STORED,
    created_at         timestamptz  NOT NULL DEFAULT now(),
    updated_at         timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_hospitals_status_city ON hospitals (status, city);
CREATE INDEX ix_hospitals_search ON hospitals USING gin (search_vector);

CREATE TABLE hospital_images (
    id           uuid PRIMARY KEY,
    hospital_id  uuid         NOT NULL REFERENCES hospitals (id) ON DELETE CASCADE,
    storage_key  varchar(300) NOT NULL UNIQUE,
    content_type varchar(80)  NOT NULL,
    caption      varchar(200) NOT NULL,
    sort_order   integer      NOT NULL DEFAULT 0,
    created_at   timestamptz  NOT NULL DEFAULT now(),
    updated_at   timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_hospital_images_hospital ON hospital_images (hospital_id, sort_order);

CREATE TABLE hospital_accreditations (
    id                 uuid PRIMARY KEY,
    hospital_id        uuid         NOT NULL REFERENCES hospitals (id) ON DELETE CASCADE,
    body               varchar(120) NOT NULL,
    certificate_number varchar(120) NOT NULL,
    valid_from         date         NOT NULL,
    valid_until        date         NOT NULL,
    status             varchar(20)  NOT NULL CHECK (status IN ('SUBMITTED', 'VERIFIED', 'REJECTED')),
    verified_by        uuid REFERENCES users (id),
    verified_at        timestamptz,
    created_at         timestamptz  NOT NULL DEFAULT now(),
    updated_at         timestamptz  NOT NULL DEFAULT now(),
    UNIQUE (hospital_id, body, certificate_number),
    CHECK (valid_until > valid_from),
    CHECK (status <> 'VERIFIED' OR (verified_by IS NOT NULL AND verified_at IS NOT NULL))
);

CREATE TABLE hospital_specialties (
    hospital_id  uuid NOT NULL REFERENCES hospitals (id) ON DELETE CASCADE,
    specialty_id uuid NOT NULL REFERENCES specialties (id),
    PRIMARY KEY (hospital_id, specialty_id)
);
CREATE INDEX ix_hospital_specialties_specialty ON hospital_specialties (specialty_id);

CREATE TABLE hospital_staff (
    id          uuid PRIMARY KEY,
    hospital_id uuid         NOT NULL REFERENCES hospitals (id) ON DELETE CASCADE,
    user_id     uuid         NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
    job_title   varchar(120) NOT NULL DEFAULT 'International patient desk',
    created_at  timestamptz  NOT NULL DEFAULT now(),
    updated_at  timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_hospital_staff_hospital ON hospital_staff (hospital_id);

-- Indicative package range published by one hospital. Still not a quotation.
CREATE TABLE hospital_treatments (
    id               uuid PRIMARY KEY,
    hospital_id      uuid           NOT NULL REFERENCES hospitals (id) ON DELETE CASCADE,
    treatment_id     uuid           NOT NULL REFERENCES treatments (id),
    package_name     varchar(160)   NOT NULL,
    description      varchar(600)   NOT NULL,
    price_min_inr    numeric(14, 2) NOT NULL CHECK (price_min_inr > 0),
    price_max_inr    numeric(14, 2) NOT NULL,
    stay_days        integer        NOT NULL CHECK (stay_days >= 0),
    included         text[]         NOT NULL DEFAULT '{}',
    excluded         text[]         NOT NULL DEFAULT '{}',
    price_source     varchar(30)    NOT NULL CHECK (price_source IN ('HOSPITAL_CONFIRMED', 'AGENCY_ESTIMATE', 'ILLUSTRATIVE')),
    last_verified_on date,
    status           varchar(20)    NOT NULL CHECK (status IN ('PENDING_REVIEW', 'PUBLISHED', 'REJECTED', 'ARCHIVED')),
    is_demo          boolean        NOT NULL DEFAULT false,
    created_at       timestamptz    NOT NULL DEFAULT now(),
    updated_at       timestamptz    NOT NULL DEFAULT now(),
    UNIQUE (hospital_id, treatment_id, package_name),
    CHECK (price_max_inr >= price_min_inr),
    CONSTRAINT ck_package_evidence CHECK (price_source <> 'HOSPITAL_CONFIRMED' OR last_verified_on IS NOT NULL)
);
CREATE INDEX ix_hospital_treatments_treatment ON hospital_treatments (treatment_id, status);

CREATE TABLE doctors (
    id                   uuid PRIMARY KEY,
    user_id              uuid UNIQUE REFERENCES users (id),
    hospital_id          uuid           NOT NULL REFERENCES hospitals (id),
    slug                 varchar(140)   NOT NULL UNIQUE,
    full_name            varchar(160)   NOT NULL,
    headline             varchar(200)   NOT NULL,
    bio                  text           NOT NULL,
    qualifications       text[]         NOT NULL DEFAULT '{}',
    registration_council varchar(160),
    registration_number  varchar(80),
    years_experience     integer        NOT NULL CHECK (years_experience BETWEEN 0 AND 70),
    languages            text[]         NOT NULL DEFAULT '{}',
    consultation_fee_inr numeric(14, 2) NOT NULL CHECK (consultation_fee_inr >= 0),
    consultation_minutes integer        NOT NULL DEFAULT 30 CHECK (consultation_minutes BETWEEN 10 AND 120),
    status               varchar(20)    NOT NULL CHECK (status IN ('DRAFT', 'PENDING_REVIEW', 'VERIFIED', 'REJECTED', 'SUSPENDED')),
    status_reason        varchar(500),
    verified_at          timestamptz,
    verified_by          uuid REFERENCES users (id),
    featured             boolean        NOT NULL DEFAULT false,
    is_demo              boolean        NOT NULL DEFAULT false,
    search_vector        tsvector GENERATED ALWAYS AS (
        setweight(to_tsvector('english', full_name), 'A') ||
        setweight(to_tsvector('english', headline), 'A') ||
        setweight(to_tsvector('english', bio), 'C')) STORED,
    created_at           timestamptz    NOT NULL DEFAULT now(),
    updated_at           timestamptz    NOT NULL DEFAULT now()
);
CREATE INDEX ix_doctors_hospital ON doctors (hospital_id, status);
CREATE INDEX ix_doctors_search ON doctors USING gin (search_vector);

CREATE TABLE doctor_specialties (
    doctor_id    uuid NOT NULL REFERENCES doctors (id) ON DELETE CASCADE,
    specialty_id uuid NOT NULL REFERENCES specialties (id),
    PRIMARY KEY (doctor_id, specialty_id)
);
CREATE INDEX ix_doctor_specialties_specialty ON doctor_specialties (specialty_id);

CREATE TABLE faqs (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    category   varchar(60)  NOT NULL,
    question   varchar(300) NOT NULL UNIQUE,
    answer     text         NOT NULL,
    featured   boolean      NOT NULL DEFAULT false,
    published  boolean      NOT NULL DEFAULT true,
    sort_order integer      NOT NULL DEFAULT 100,
    created_at timestamptz  NOT NULL DEFAULT now(),
    updated_at timestamptz  NOT NULL DEFAULT now()
);
