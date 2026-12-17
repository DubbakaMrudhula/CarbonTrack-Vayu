-- V27__user_email_digest_reports.sql
-- Track automatic 7-day carbon digest and monthly CSV report delivery per user

ALTER TABLE user_preferences
    ADD COLUMN email_reports_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN last_weekly_digest_date DATE NULL,
    ADD COLUMN last_monthly_digest_month VARCHAR(7) NULL;
