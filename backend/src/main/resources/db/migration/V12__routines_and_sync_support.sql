-- V12: Recurring routines table and activity log source, routine link, and offline sync idempotency support

CREATE TABLE routines (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(60) NOT NULL,
    activity_type VARCHAR(100) NOT NULL,
    unit VARCHAR(50) NOT NULL,
    quantity NUMERIC(12, 4) NOT NULL CHECK (quantity > 0),
    days_of_week VARCHAR(20) NOT NULL,
    auto_log BOOLEAN NOT NULL DEFAULT FALSE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_routines_user_active ON routines(user_id, active);

ALTER TABLE activity_logs
    ADD COLUMN source VARCHAR(20) NOT NULL DEFAULT 'MANUAL',
    ADD COLUMN routine_id BIGINT NULL REFERENCES routines(id) ON DELETE SET NULL,
    ADD COLUMN client_request_id UUID NULL;

ALTER TABLE activity_logs
    ADD CONSTRAINT uq_activity_logs_user_client_request UNIQUE (user_id, client_request_id);

CREATE UNIQUE INDEX uq_activity_logs_routine_date
    ON activity_logs(routine_id, log_date)
    WHERE routine_id IS NOT NULL;
