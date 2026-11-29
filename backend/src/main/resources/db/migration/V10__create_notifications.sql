-- V10__create_notifications.sql
-- Create notifications table for goal alerts, threshold updates and earned badges.

CREATE TABLE notifications (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    goal_id BIGINT NULL,
    dedupe_key VARCHAR(120) NULL,
    read_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_notifications_goal FOREIGN KEY (goal_id) REFERENCES goals(id) ON DELETE SET NULL,
    CONSTRAINT chk_notifications_type CHECK (type IN ('GOAL_OVER_TARGET', 'GOAL_ON_TRACK', 'GOAL_ACHIEVED', 'GOAL_FAILED', 'BADGE_EARNED')),
    CONSTRAINT uq_notifications_user_dedupe UNIQUE (user_id, dedupe_key)
);

CREATE INDEX idx_notifications_user_read_created ON notifications (user_id, read_at, created_at);

