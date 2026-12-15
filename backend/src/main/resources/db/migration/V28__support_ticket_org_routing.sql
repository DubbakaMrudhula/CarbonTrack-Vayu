-- V28__support_ticket_org_routing.sql
-- Route organization member tickets to their organization first, with escalation to admin.

ALTER TABLE support_tickets
    ADD COLUMN organization_id BIGINT NULL,
    ADD COLUMN target_level VARCHAR(20) NOT NULL DEFAULT 'ADMIN',
    ADD COLUMN org_reply TEXT NULL,
    ADD COLUMN org_replied_by_user_id BIGINT NULL,
    ADD COLUMN org_replied_at TIMESTAMPTZ NULL,
    ADD COLUMN escalated_to_admin BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN escalated_at TIMESTAMPTZ NULL,
    ADD COLUMN escalation_reason TEXT NULL;

ALTER TABLE support_tickets
    ADD CONSTRAINT fk_support_tickets_org
        FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL,
    ADD CONSTRAINT fk_support_tickets_org_replier
        FOREIGN KEY (org_replied_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
    ADD CONSTRAINT chk_support_ticket_target_level
        CHECK (target_level IN ('ORGANIZATION', 'ADMIN'));

CREATE INDEX idx_support_tickets_org_target
    ON support_tickets (organization_id, target_level, created_at DESC);
