-- V19__create_organizations.sql
-- Create organizations and organization_members tables for consented team aggregate dashboards

CREATE TABLE organizations (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    member_invite_code VARCHAR(10) NOT NULL UNIQUE,
    manager_invite_code VARCHAR(10) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE organization_members (
    id BIGSERIAL PRIMARY KEY,
    organization_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL UNIQUE,
    role VARCHAR(20) NOT NULL,
    display_name VARCHAR(60) NOT NULL,
    share_with_org BOOLEAN NOT NULL DEFAULT true,
    consent_at TIMESTAMPTZ NOT NULL,
    consent_version INTEGER NOT NULL DEFAULT 1,
    joined_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT fk_org_members_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
    CONSTRAINT fk_org_members_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT chk_org_members_role CHECK (role IN ('MEMBER', 'MANAGER'))
);

CREATE INDEX idx_org_members_org_id ON organization_members (organization_id);
CREATE INDEX idx_org_members_user_id ON organization_members (user_id);
