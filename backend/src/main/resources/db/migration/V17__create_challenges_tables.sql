-- V17__create_challenges_tables.sql
-- Seed prerequisite weekly challenge templates and user challenge participation tracking

CREATE TABLE challenge_templates (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(100) NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(50) NULL,
    target_days INTEGER NOT NULL DEFAULT 5,
    sort_order INTEGER NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_challenge_templates_category CHECK (category IS NULL OR category IN ('TRANSPORTATION', 'ELECTRICITY', 'FOOD', 'SHOPPING'))
);

CREATE TABLE user_challenges (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    template_id BIGINT NOT NULL,
    week_start DATE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    joined_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ NULL,
    CONSTRAINT fk_user_challenges_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_challenges_template FOREIGN KEY (template_id) REFERENCES challenge_templates(id) ON DELETE CASCADE,
    CONSTRAINT chk_user_challenges_status CHECK (status IN ('ACTIVE', 'COMPLETED', 'NOT_COMPLETED')),
    CONSTRAINT uq_user_challenges_user_template_week UNIQUE (user_id, template_id, week_start)
);

CREATE INDEX idx_user_challenges_template_week ON user_challenges (template_id, week_start);
CREATE INDEX idx_user_challenges_user_week ON user_challenges (user_id, week_start);

INSERT INTO challenge_templates (code, title, description, category, target_days, sort_order, active)
VALUES
    ('WEEKLY_TRANSIT_FIVE', 'Five Days of Transit Logging', 'Log transportation choices on at least 5 days this week to observe daily commute patterns.', 'TRANSPORTATION', 5, 1, true),
    ('WEEKLY_ENERGY_AUDIT', 'Five Days of Energy Awareness', 'Track household electricity usage on at least 5 days this week.', 'ELECTRICITY', 5, 2, true),
    ('WEEKLY_MINDFUL_MEALS', 'Five Days of Meal Tracking', 'Record daily food choices on at least 5 days this week.', 'FOOD', 5, 3, true),
    ('WEEKLY_FULL_LEDGER', 'Steady Daily Logging', 'Log at least one activity on 5 days during this ISO week.', NULL, 5, 4, true)
ON CONFLICT (code) DO NOTHING;
