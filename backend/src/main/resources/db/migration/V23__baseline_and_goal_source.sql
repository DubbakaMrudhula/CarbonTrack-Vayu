-- V23__baseline_and_goal_source.sql
-- Store user baseline quiz estimates, goal baseline source, and dashboard prompt dismissal state

CREATE TABLE IF NOT EXISTS user_baselines (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    answers JSONB NOT NULL,
    daily_kg_estimate NUMERIC(12,4) NOT NULL,
    breakdown JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE goals
    ADD COLUMN IF NOT EXISTS baseline_source VARCHAR(10) NOT NULL DEFAULT 'HISTORY';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_goals_baseline_source'
    ) THEN
        ALTER TABLE goals
            ADD CONSTRAINT chk_goals_baseline_source CHECK (baseline_source IN ('HISTORY', 'QUIZ'));
    END IF;
END $$;

ALTER TABLE user_preferences
    ADD COLUMN IF NOT EXISTS baseline_prompt_dismissed BOOLEAN NOT NULL DEFAULT FALSE;
