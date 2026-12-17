-- V9__extend_goals.sql
-- Extend goals table with baseline, target daily figures, tracking periods and completion metrics.
-- Add index on activity_logs for benchmarking performance and partial unique index for active goals.

-- 1. Harmonize existing goal status values if any
UPDATE goals
SET status = 'ACHIEVED'
WHERE status = 'COMPLETED';

-- 2. Extend goals table columns
ALTER TABLE goals
    ADD COLUMN IF NOT EXISTS title VARCHAR(200) NOT NULL DEFAULT 'Carbon Reduction Goal',
    ADD COLUMN IF NOT EXISTS target_reduction_pct NUMERIC(5,2) NOT NULL DEFAULT 10.00,
    ADD COLUMN IF NOT EXISTS baseline_daily_kg NUMERIC(12,4),
    ADD COLUMN IF NOT EXISTS target_daily_kg NUMERIC(12,4),
    ADD COLUMN IF NOT EXISTS period_days INTEGER,
    ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS final_total_kg NUMERIC(14,4);

-- 3. Relax target_emission_kg_co2e not-null constraint to allow daily target calculations
ALTER TABLE goals ALTER COLUMN target_emission_kg_co2e DROP NOT NULL;

-- 4. Enforce strict status check constraint
ALTER TABLE goals
    DROP CONSTRAINT IF EXISTS chk_goals_status;

ALTER TABLE goals
    ADD CONSTRAINT chk_goals_status
    CHECK (status IN ('ACTIVE', 'ACHIEVED', 'FAILED', 'CANCELLED'));

-- 5. Partial unique index: at most one ACTIVE goal per user
CREATE UNIQUE INDEX IF NOT EXISTS idx_goals_user_active
    ON goals (user_id)
    WHERE status = 'ACTIVE';

-- 6. Composite index on activity_logs for benchmarking cohorts and date filtering
CREATE INDEX IF NOT EXISTS idx_activity_logs_log_date_user
    ON activity_logs (log_date, user_id);

