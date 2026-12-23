-- Identity, roles, permissions and sessions
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE roles (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code         varchar(40)  NOT NULL UNIQUE,
    name         varchar(80)  NOT NULL,
    description  varchar(300) NOT NULL,
    mfa_required boolean      NOT NULL DEFAULT true,
    created_at   timestamptz  NOT NULL DEFAULT now(),
    updated_at   timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE permissions (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code        varchar(60)  NOT NULL UNIQUE,
    description varchar(300) NOT NULL,
    created_at  timestamptz  NOT NULL DEFAULT now(),
    updated_at  timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE role_permissions (
    role_id       uuid NOT NULL REFERENCES roles (id) ON DELETE CASCADE,
    permission_id uuid NOT NULL REFERENCES permissions (id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE users (
    id                    uuid PRIMARY KEY,
    email                 varchar(254) NOT NULL,
    password_hash         varchar(255) NOT NULL,
    full_name             varchar(160) NOT NULL,
    phone                 varchar(32),
    role_id               uuid         NOT NULL REFERENCES roles (id),
    status                varchar(20)  NOT NULL CHECK (status IN ('PENDING_EMAIL', 'ACTIVE', 'SUSPENDED', 'CLOSED')),
    email_verified_at     timestamptz,
    preferred_language    varchar(8)   NOT NULL DEFAULT 'en',
    time_zone             varchar(64)  NOT NULL DEFAULT 'UTC',
    mfa_enabled           boolean      NOT NULL DEFAULT false,
    mfa_secret            text,
    failed_login_attempts integer      NOT NULL DEFAULT 0,
    locked_until          timestamptz,
    last_login_at         timestamptz,
    password_changed_at   timestamptz  NOT NULL DEFAULT now(),
    whatsapp_opt_in       boolean      NOT NULL DEFAULT false,
    is_demo               boolean      NOT NULL DEFAULT false,
    created_at            timestamptz  NOT NULL DEFAULT now(),
    updated_at            timestamptz  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_users_email ON users (lower(email));
CREATE INDEX ix_users_role_status ON users (role_id, status);

CREATE TABLE refresh_tokens (
    id            uuid PRIMARY KEY,
    user_id       uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    family_id     uuid        NOT NULL,
    token_hash    varchar(64) NOT NULL UNIQUE,
    expires_at    timestamptz NOT NULL,
    rotated_at    timestamptz,
    revoked_at    timestamptz,
    revoke_reason varchar(60),
    user_agent    varchar(300),
    ip_address    varchar(64),
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_refresh_tokens_user ON refresh_tokens (user_id, revoked_at);
CREATE INDEX ix_refresh_tokens_family ON refresh_tokens (family_id);
CREATE INDEX ix_refresh_tokens_expiry ON refresh_tokens (expires_at);

CREATE TABLE one_time_codes (
    id          uuid PRIMARY KEY,
    user_id     uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    purpose     varchar(30) NOT NULL CHECK (purpose IN ('VERIFY_EMAIL', 'RESET_PASSWORD')),
    code_hash   varchar(64) NOT NULL,
    expires_at  timestamptz NOT NULL,
    consumed_at timestamptz,
    attempts    integer     NOT NULL DEFAULT 0,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_one_time_codes_lookup ON one_time_codes (user_id, purpose, created_at DESC);

CREATE TABLE mfa_recovery_codes (
    id         uuid PRIMARY KEY,
    user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    code_hash  varchar(64) NOT NULL,
    used_at    timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_mfa_recovery_user ON mfa_recovery_codes (user_id);

CREATE TABLE system_settings (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    setting_key varchar(100) NOT NULL UNIQUE,
    value       text         NOT NULL,
    value_type  varchar(20)  NOT NULL CHECK (value_type IN ('STRING', 'NUMBER', 'BOOLEAN')),
    description varchar(400) NOT NULL,
    updated_by  uuid REFERENCES users (id),
    created_at  timestamptz  NOT NULL DEFAULT now(),
    updated_at  timestamptz  NOT NULL DEFAULT now()
);
