-- V29__organization_document_verification.sql
-- Add document verification columns to organizations for Admin review and approval.

ALTER TABLE organizations
    ADD COLUMN verification_status VARCHAR(30) NOT NULL DEFAULT 'UNSUBMITTED',
    ADD COLUMN verification_doc_name VARCHAR(255) NULL,
    ADD COLUMN verification_doc_type VARCHAR(100) NULL,
    ADD COLUMN verification_doc_data TEXT NULL,
    ADD COLUMN verification_notes TEXT NULL,
    ADD COLUMN verification_submitted_at TIMESTAMPTZ NULL,
    ADD COLUMN verification_reviewed_at TIMESTAMPTZ NULL,
    ADD COLUMN verification_review_note TEXT NULL,
    ADD COLUMN verification_reviewed_by_user_id BIGINT NULL;

ALTER TABLE organizations
    ADD CONSTRAINT fk_organizations_verification_reviewer
        FOREIGN KEY (verification_reviewed_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
    ADD CONSTRAINT chk_org_verification_status
        CHECK (verification_status IN ('UNSUBMITTED', 'PENDING', 'VERIFIED', 'REJECTED'));
