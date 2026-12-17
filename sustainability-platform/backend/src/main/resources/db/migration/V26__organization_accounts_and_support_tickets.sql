-- V26__organization_accounts_and_support_tickets.sql
-- Link organizations optionally to dedicated ORGANIZATION user accounts and add support tickets table

ALTER TABLE organizations
    ADD COLUMN owner_user_id BIGINT NULL UNIQUE,
    ADD COLUMN contact_email VARCHAR(255) NULL;

ALTER TABLE organizations
    ADD CONSTRAINT fk_organizations_owner_user
        FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE;

CREATE TABLE support_tickets (
    id BIGSERIAL PRIMARY KEY,
    ticket_code VARCHAR(20) NOT NULL UNIQUE,
    created_by_user_id BIGINT NOT NULL,
    creator_role VARCHAR(32) NOT NULL,
    contact_email VARCHAR(255) NOT NULL,
    subject VARCHAR(150) NOT NULL,
    category VARCHAR(40) NOT NULL,
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    message TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    admin_reply TEXT NULL,
    replied_by_user_id BIGINT NULL,
    replied_at TIMESTAMPTZ NULL,
    email_status VARCHAR(30) NOT NULL DEFAULT 'NOT_CONFIGURED',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_support_tickets_creator FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_support_tickets_replier FOREIGN KEY (replied_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_support_ticket_status CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
    CONSTRAINT chk_support_ticket_priority CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH'))
);

CREATE INDEX idx_support_tickets_creator ON support_tickets (created_by_user_id, created_at DESC);
CREATE INDEX idx_support_tickets_status ON support_tickets (status, created_at DESC);
