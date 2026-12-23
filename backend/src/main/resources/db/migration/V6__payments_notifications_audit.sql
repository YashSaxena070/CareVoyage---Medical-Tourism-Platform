-- Invoices, payments, refunds, webhooks, notifications and the audit trail
CREATE TABLE invoices (
    id             uuid PRIMARY KEY,
    invoice_number varchar(24)    NOT NULL UNIQUE,
    patient_id     uuid           NOT NULL REFERENCES patient_profiles (id),
    quotation_id   uuid REFERENCES quotations (id),
    hospital_id    uuid REFERENCES hospitals (id),
    invoice_type   varchar(20)    NOT NULL CHECK (invoice_type IN ('AGENCY_SERVICE', 'HOSPITAL', 'TRAVEL', 'CONSULTATION')),
    status         varchar(20)    NOT NULL CHECK (status IN ('DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'VOID')),
    subtotal_inr   numeric(14, 2) NOT NULL CHECK (subtotal_inr >= 0),
    tax_inr        numeric(14, 2) NOT NULL DEFAULT 0 CHECK (tax_inr >= 0),
    total_inr      numeric(14, 2) NOT NULL CHECK (total_inr > 0),
    paid_inr       numeric(14, 2) NOT NULL DEFAULT 0 CHECK (paid_inr >= 0),
    due_date       date           NOT NULL,
    issued_at      timestamptz,
    note           varchar(600),
    created_by     uuid REFERENCES users (id),
    created_at     timestamptz    NOT NULL DEFAULT now(),
    updated_at     timestamptz    NOT NULL DEFAULT now(),
    CHECK (total_inr = subtotal_inr + tax_inr),
    CHECK (paid_inr <= total_inr),
    CHECK (invoice_type <> 'HOSPITAL' OR hospital_id IS NOT NULL)
);
CREATE INDEX ix_invoices_patient ON invoices (patient_id, status);
CREATE INDEX ix_invoices_type ON invoices (invoice_type, status, issued_at);

CREATE TABLE invoice_items (
    id              uuid PRIMARY KEY,
    invoice_id      uuid           NOT NULL REFERENCES invoices (id) ON DELETE CASCADE,
    description     varchar(300)   NOT NULL,
    quantity        integer        NOT NULL CHECK (quantity > 0),
    unit_amount_inr numeric(14, 2) NOT NULL CHECK (unit_amount_inr >= 0),
    amount_inr      numeric(14, 2) NOT NULL CHECK (amount_inr >= 0),
    sort_order      integer        NOT NULL DEFAULT 0,
    created_at      timestamptz    NOT NULL DEFAULT now(),
    updated_at      timestamptz    NOT NULL DEFAULT now()
);
CREATE INDEX ix_invoice_items ON invoice_items (invoice_id, sort_order);

-- No card data is ever received by the platform, so there is nowhere to store it
CREATE TABLE payments (
    id                     uuid PRIMARY KEY,
    reference              varchar(24)     NOT NULL UNIQUE,
    invoice_id             uuid            NOT NULL REFERENCES invoices (id),
    patient_id             uuid            NOT NULL REFERENCES patient_profiles (id),
    status                 varchar(30)     NOT NULL CHECK (status IN
        ('CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'PARTIALLY_REFUNDED', 'REFUNDED')),
    amount_inr             numeric(14, 2)  NOT NULL CHECK (amount_inr > 0),
    refunded_inr           numeric(14, 2)  NOT NULL DEFAULT 0 CHECK (refunded_inr >= 0),
    charge_currency        varchar(3)      NOT NULL,
    charge_amount          numeric(14, 2)  NOT NULL CHECK (charge_amount > 0),
    exchange_rate          numeric(20, 10) NOT NULL,
    exchange_rate_provider varchar(80)     NOT NULL,
    exchange_rate_at       timestamptz     NOT NULL,
    provider               varchar(20)     NOT NULL CHECK (provider IN ('RAZORPAY', 'SANDBOX', 'OFFLINE')),
    provider_order_id      varchar(80) UNIQUE,
    provider_payment_id    varchar(80) UNIQUE,
    method                 varchar(40),
    failure_reason         varchar(400),
    paid_at                timestamptz,
    recorded_by            uuid REFERENCES users (id),
    created_at             timestamptz     NOT NULL DEFAULT now(),
    updated_at             timestamptz     NOT NULL DEFAULT now(),
    CHECK (refunded_inr <= amount_inr)
);
CREATE INDEX ix_payments_invoice ON payments (invoice_id);
CREATE INDEX ix_payments_patient ON payments (patient_id, created_at DESC);
CREATE INDEX ix_payments_status ON payments (status, paid_at);

CREATE TABLE refunds (
    id                 uuid PRIMARY KEY,
    payment_id         uuid           NOT NULL REFERENCES payments (id),
    amount_inr         numeric(14, 2) NOT NULL CHECK (amount_inr > 0),
    reason             varchar(600)   NOT NULL,
    status             varchar(20)    NOT NULL CHECK (status IN ('REQUESTED', 'PROCESSING', 'COMPLETED', 'REJECTED', 'FAILED')),
    provider_refund_id varchar(80) UNIQUE,
    requested_by       uuid           NOT NULL REFERENCES users (id),
    decided_by         uuid REFERENCES users (id),
    decided_at         timestamptz,
    decision_note      varchar(600),
    completed_at       timestamptz,
    created_at         timestamptz    NOT NULL DEFAULT now(),
    updated_at         timestamptz    NOT NULL DEFAULT now()
);
CREATE INDEX ix_refunds_payment ON refunds (payment_id);
CREATE INDEX ix_refunds_status ON refunds (status, created_at);

CREATE TABLE payment_webhook_events (
    id           uuid PRIMARY KEY,
    provider     varchar(20)  NOT NULL,
    event_id     varchar(120) NOT NULL,
    event_type   varchar(80)  NOT NULL,
    payload_hash varchar(64)  NOT NULL,
    payment_id   uuid REFERENCES payments (id),
    status       varchar(20)  NOT NULL CHECK (status IN ('PROCESSED', 'IGNORED', 'FAILED')),
    detail       varchar(400),
    created_at   timestamptz  NOT NULL DEFAULT now(),
    updated_at   timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT uq_webhook_event UNIQUE (provider, event_id)
);
CREATE INDEX ix_webhook_events_created ON payment_webhook_events (created_at DESC);

CREATE TABLE notifications (
    id                  uuid PRIMARY KEY,
    user_id             uuid REFERENCES users (id) ON DELETE CASCADE,
    recipient           varchar(254),
    channel             varchar(20)   NOT NULL CHECK (channel IN ('IN_APP', 'EMAIL', 'WHATSAPP')),
    notification_type   varchar(50)   NOT NULL,
    title               varchar(200)  NOT NULL,
    body                text          NOT NULL,
    link                varchar(300),
    sensitive           boolean       NOT NULL DEFAULT false,
    status              varchar(20)   NOT NULL CHECK (status IN ('QUEUED', 'SENT', 'DELIVERED', 'FAILED', 'SKIPPED')),
    provider            varchar(40),
    provider_message_id varchar(160),
    error               varchar(400),
    attempts            integer       NOT NULL DEFAULT 0,
    next_attempt_at     timestamptz   NOT NULL,
    sent_at             timestamptz,
    read_at             timestamptz,
    created_at          timestamptz   NOT NULL DEFAULT now(),
    updated_at          timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX ix_notifications_user ON notifications (user_id, channel, created_at DESC);
CREATE INDEX ix_notifications_unread ON notifications (user_id) WHERE channel = 'IN_APP' AND read_at IS NULL;
CREATE INDEX ix_notifications_queue ON notifications (next_attempt_at) WHERE status = 'QUEUED';
CREATE INDEX ix_notifications_provider ON notifications (provider_message_id);

CREATE TABLE audit_logs (
    id            uuid PRIMARY KEY,
    actor_user_id uuid,
    actor_role    varchar(40),
    action        varchar(80)  NOT NULL,
    entity_type   varchar(60)  NOT NULL,
    entity_id     uuid,
    patient_id    uuid,
    summary       varchar(600) NOT NULL,
    ip_address    varchar(64),
    created_at    timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_audit_created ON audit_logs (created_at DESC);
CREATE INDEX ix_audit_entity ON audit_logs (entity_type, entity_id);
CREATE INDEX ix_audit_patient ON audit_logs (patient_id, created_at DESC);
CREATE INDEX ix_audit_actor ON audit_logs (actor_user_id, created_at DESC);

-- The audit trail is append-only
CREATE FUNCTION reject_audit_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs is append-only';
END $$;
CREATE TRIGGER audit_logs_append_only BEFORE UPDATE OR DELETE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION reject_audit_change();
