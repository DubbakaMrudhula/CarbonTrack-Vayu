-- V22__activity_time_of_day.sql
-- Add optional time of day (HH:MM) to activity_logs for Day Replay visualization

ALTER TABLE activity_logs
    ADD COLUMN IF NOT EXISTS time_of_day TIME NULL;

CREATE INDEX IF NOT EXISTS idx_activity_logs_user_date_time
    ON activity_logs (user_id, log_date, time_of_day);
