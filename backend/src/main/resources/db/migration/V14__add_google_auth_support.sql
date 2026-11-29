-- V14__add_google_auth_support.sql
-- Support Google Sign-In accounts without requiring a local password

ALTER TABLE users
    ALTER COLUMN password_hash DROP NOT NULL;

ALTER TABLE users
    ADD COLUMN auth_provider VARCHAR(32) NOT NULL DEFAULT 'LOCAL',
    ADD COLUMN google_subject VARCHAR(255) NULL;

CREATE UNIQUE INDEX uk_users_google_subject
    ON users (google_subject)
    WHERE google_subject IS NOT NULL;
