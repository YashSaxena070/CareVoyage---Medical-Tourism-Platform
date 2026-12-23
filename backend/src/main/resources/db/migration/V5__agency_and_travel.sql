-- Coordinator CRM, messaging, travel and accommodation
CREATE TABLE coordinators (
    id                  uuid PRIMARY KEY,
    user_id             uuid        NOT NULL UNIQUE REFERENCES users (id),
    languages           text[]      NOT NULL DEFAULT '{en}',
    max_active_patients integer     NOT NULL DEFAULT 25 CHECK (max_active_patients BETWEEN 1 AND 500),
    available           boolean     NOT NULL DEFAULT true,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE patient_assignments (
    id             uuid PRIMARY KEY,
    patient_id     uuid        NOT NULL REFERENCES patient_profiles (id) ON DELETE CASCADE,
    coordinator_id uuid        NOT NULL REFERENCES coordinators (id),
    method         varchar(10) NOT NULL CHECK (method IN ('AUTO', 'MANUAL')),
    assigned_by    uuid REFERENCES users (id),
    assigned_at    timestamptz NOT NULL,
    reason         varchar(400) NOT NULL,
    ended_at       timestamptz,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_assignment_active ON patient_assignments (patient_id) WHERE ended_at IS NULL;
CREATE INDEX ix_assignment_coordinator ON patient_assignments (coordinator_id) WHERE ended_at IS NULL;

CREATE TABLE tasks (
    id               uuid PRIMARY KEY,
    patient_id       uuid REFERENCES patient_profiles (id) ON DELETE CASCADE,
    assignee_id      uuid REFERENCES users (id),
    created_by       uuid REFERENCES users (id),
    task_type        varchar(20)  NOT NULL CHECK (task_type IN ('GENERAL', 'CALL', 'DOCUMENT', 'TRAVEL', 'FOLLOW_UP')),
    title            varchar(200) NOT NULL,
    detail           varchar(1000),
    system_key       varchar(40),
    priority         varchar(10)  NOT NULL CHECK (priority IN ('LOW', 'NORMAL', 'HIGH')),
    status           varchar(20)  NOT NULL CHECK (status IN ('OPEN', 'IN_PROGRESS', 'DONE', 'CANCELLED')),
    due_at           timestamptz,
    completed_at     timestamptz,
    reminder_sent_at timestamptz,
    created_at       timestamptz  NOT NULL DEFAULT now(),
    updated_at       timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_tasks_assignee ON tasks (assignee_id, status, due_at);
CREATE INDEX ix_tasks_patient ON tasks (patient_id, status);

CREATE TABLE internal_notes (
    id         uuid PRIMARY KEY,
    patient_id uuid        NOT NULL REFERENCES patient_profiles (id) ON DELETE CASCADE,
    author_id  uuid        NOT NULL REFERENCES users (id),
    body       text        NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_notes_patient ON internal_notes (patient_id, created_at DESC);

CREATE TABLE conversations (
    id              uuid PRIMARY KEY,
    patient_id      uuid        NOT NULL UNIQUE REFERENCES patient_profiles (id) ON DELETE CASCADE,
    last_message_at timestamptz,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE messages (
    id              uuid PRIMARY KEY,
    conversation_id uuid        NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
    sender_id       uuid        NOT NULL REFERENCES users (id),
    from_patient    boolean     NOT NULL,
    body            text        NOT NULL,
    read_at         timestamptz,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_messages_conversation ON messages (conversation_id, created_at);
CREATE INDEX ix_messages_unread ON messages (conversation_id) WHERE read_at IS NULL;

CREATE TABLE travel_partners (
    id           uuid PRIMARY KEY,
    user_id      uuid         NOT NULL UNIQUE REFERENCES users (id),
    company_name varchar(180) NOT NULL,
    cities       text[]       NOT NULL DEFAULT '{}',
    services     text[]       NOT NULL DEFAULT '{}',
    active       boolean      NOT NULL DEFAULT true,
    created_at   timestamptz  NOT NULL DEFAULT now(),
    updated_at   timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE accommodations (
    id                    uuid PRIMARY KEY,
    name                  varchar(180)   NOT NULL,
    stay_type             varchar(30)    NOT NULL CHECK (stay_type IN ('HOTEL', 'SERVICED_APARTMENT', 'GUEST_HOUSE')),
    city                  varchar(80)    NOT NULL,
    address               varchar(300)   NOT NULL,
    near_hospital_id      uuid REFERENCES hospitals (id),
    distance_km           numeric(5, 1),
    nightly_rate_inr      numeric(14, 2) NOT NULL CHECK (nightly_rate_inr > 0),
    max_guests            integer        NOT NULL DEFAULT 2 CHECK (max_guests > 0),
    amenities             text[]         NOT NULL DEFAULT '{}',
    wheelchair_accessible boolean        NOT NULL DEFAULT false,
    active                boolean        NOT NULL DEFAULT true,
    is_demo               boolean        NOT NULL DEFAULT false,
    created_at            timestamptz    NOT NULL DEFAULT now(),
    updated_at            timestamptz    NOT NULL DEFAULT now(),
    UNIQUE (name, city)
);
CREATE INDEX ix_accommodations_city ON accommodations (city, active);

CREATE TABLE travel_itineraries (
    id             uuid PRIMARY KEY,
    patient_id     uuid        NOT NULL UNIQUE REFERENCES patient_profiles (id) ON DELETE CASCADE,
    arrival_date   date,
    departure_date date,
    destination_city varchar(80),
    companions     integer     NOT NULL DEFAULT 0 CHECK (companions BETWEEN 0 AND 10),
    status         varchar(20) NOT NULL CHECK (status IN ('PLANNING', 'CONFIRMED', 'ARRIVED', 'COMPLETED')),
    note           varchar(1000),
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now(),
    CHECK (departure_date IS NULL OR arrival_date IS NULL OR departure_date >= arrival_date)
);

CREATE TABLE travel_bookings (
    id                 uuid PRIMARY KEY,
    itinerary_id       uuid           NOT NULL REFERENCES travel_itineraries (id) ON DELETE CASCADE,
    patient_id         uuid           NOT NULL REFERENCES patient_profiles (id),
    booking_type       varchar(20)    NOT NULL CHECK (booking_type IN
        ('FLIGHT', 'VISA', 'SIM_CARD', 'TRANSLATION', 'TOURISM', 'OTHER')),
    status             varchar(20)    NOT NULL CHECK (status IN ('REQUESTED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    title              varchar(200)   NOT NULL,
    detail             varchar(1000),
    provider_name      varchar(160),
    confirmation_code  varchar(80),
    starts_at          timestamptz,
    ends_at            timestamptz,
    from_place         varchar(160),
    to_place           varchar(160),
    amount_inr         numeric(14, 2) NOT NULL DEFAULT 0 CHECK (amount_inr >= 0),
    partner_id         uuid REFERENCES travel_partners (id),
    source             varchar(20)    NOT NULL DEFAULT 'MANUAL',
    requested_by_patient boolean      NOT NULL DEFAULT false,
    reminder_sent_at   timestamptz,
    created_at         timestamptz    NOT NULL DEFAULT now(),
    updated_at         timestamptz    NOT NULL DEFAULT now()
);
CREATE INDEX ix_travel_bookings_itinerary ON travel_bookings (itinerary_id, starts_at);
CREATE INDEX ix_travel_bookings_partner ON travel_bookings (partner_id, status);

CREATE TABLE transport_bookings (
    id               uuid PRIMARY KEY,
    itinerary_id     uuid           NOT NULL REFERENCES travel_itineraries (id) ON DELETE CASCADE,
    patient_id       uuid           NOT NULL REFERENCES patient_profiles (id),
    transport_type   varchar(30)    NOT NULL CHECK (transport_type IN
        ('AIRPORT_PICKUP', 'AIRPORT_DROP', 'HOSPITAL_TRANSFER', 'PRIVATE_CAR')),
    status           varchar(20)    NOT NULL CHECK (status IN ('REQUESTED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    pickup_at        timestamptz    NOT NULL,
    pickup_place     varchar(200)   NOT NULL,
    drop_place       varchar(200)   NOT NULL,
    flight_number    varchar(20),
    passengers       integer        NOT NULL DEFAULT 1 CHECK (passengers BETWEEN 1 AND 12),
    wheelchair       boolean        NOT NULL DEFAULT false,
    driver_name      varchar(160),
    driver_phone     varchar(32),
    vehicle          varchar(120),
    amount_inr       numeric(14, 2) NOT NULL DEFAULT 0 CHECK (amount_inr >= 0),
    partner_id       uuid REFERENCES travel_partners (id),
    requested_by_patient boolean    NOT NULL DEFAULT false,
    reminder_sent_at timestamptz,
    created_at       timestamptz    NOT NULL DEFAULT now(),
    updated_at       timestamptz    NOT NULL DEFAULT now()
);
CREATE INDEX ix_transport_itinerary ON transport_bookings (itinerary_id, pickup_at);
CREATE INDEX ix_transport_partner ON transport_bookings (partner_id, status, pickup_at);

CREATE TABLE accommodation_bookings (
    id                uuid PRIMARY KEY,
    itinerary_id      uuid           NOT NULL REFERENCES travel_itineraries (id) ON DELETE CASCADE,
    patient_id        uuid           NOT NULL REFERENCES patient_profiles (id),
    accommodation_id  uuid           NOT NULL REFERENCES accommodations (id),
    status            varchar(20)    NOT NULL CHECK (status IN ('REQUESTED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    check_in          date           NOT NULL,
    check_out         date           NOT NULL,
    guests            integer        NOT NULL DEFAULT 1 CHECK (guests BETWEEN 1 AND 12),
    attendant         boolean        NOT NULL DEFAULT false,
    nightly_rate_inr  numeric(14, 2) NOT NULL CHECK (nightly_rate_inr >= 0),
    amount_inr        numeric(14, 2) NOT NULL CHECK (amount_inr >= 0),
    confirmation_code varchar(80),
    partner_id        uuid REFERENCES travel_partners (id),
    requested_by_patient boolean     NOT NULL DEFAULT false,
    created_at        timestamptz    NOT NULL DEFAULT now(),
    updated_at        timestamptz    NOT NULL DEFAULT now(),
    CHECK (check_out > check_in)
);
CREATE INDEX ix_stays_itinerary ON accommodation_bookings (itinerary_id, check_in);
CREATE INDEX ix_stays_partner ON accommodation_bookings (partner_id, status);
