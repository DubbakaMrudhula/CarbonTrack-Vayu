-- V24__challenges_prompt15.sql
-- Extend challenges schema with rule evaluation metadata, progress tracking, notifications CHECK, templates, and badges

ALTER TABLE challenge_templates
    ADD COLUMN IF NOT EXISTS rule_type VARCHAR(40) NOT NULL DEFAULT 'LOG_DAYS',
    ADD COLUMN IF NOT EXISTS target INTEGER NOT NULL DEFAULT 5,
    ADD COLUMN IF NOT EXISTS rule_params JSONB NOT NULL DEFAULT '{}'::jsonb;

UPDATE challenge_templates
SET target = COALESCE(target_days, 5),
    rule_type = 'LOG_DAYS'
WHERE rule_type = 'LOG_DAYS';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_challenge_templates_rule_type'
    ) THEN
        ALTER TABLE challenge_templates
            ADD CONSTRAINT chk_challenge_templates_rule_type CHECK (
                rule_type IN (
                    'DAY_WITHOUT_GROUPS',
                    'DAYS_WITH_GROUPS',
                    'DAYS_WITH_TYPES',
                    'LOG_DAYS',
                    'WEEK_TOTAL_BELOW_OWN_AVERAGE'
                )
            );
    END IF;
END $$;

ALTER TABLE user_challenges
    ADD COLUMN IF NOT EXISTS progress INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE user_challenges DROP CONSTRAINT IF EXISTS chk_user_challenges_status;
ALTER TABLE user_challenges
    ADD CONSTRAINT chk_user_challenges_status
    CHECK (status IN ('ACTIVE', 'COMPLETED', 'FAILED', 'NOT_COMPLETED'));

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS chk_notifications_type;
ALTER TABLE notifications
    ADD CONSTRAINT chk_notifications_type CHECK (
        type IN (
            'GOAL_OVER_TARGET',
            'GOAL_ON_TRACK',
            'GOAL_ACHIEVED',
            'GOAL_FAILED',
            'BADGE_EARNED',
            'COMMUNITY_NOTICE',
            'CHALLENGE_COMPLETED'
        )
    );

INSERT INTO challenge_templates (code, title, description, category, target_days, rule_type, target, rule_params, sort_order, active)
VALUES
    ('NO_CAR_3', 'challenges.templates.NO_CAR_3.title', 'challenges.templates.NO_CAR_3.description', 'TRANSPORTATION', 3, 'DAY_WITHOUT_GROUPS', 3, '{"groups":["Car (own)","Cab or taxi"]}'::jsonb, 10, true),
    ('PUBLIC_TRANSPORT_4', 'challenges.templates.PUBLIC_TRANSPORT_4.title', 'challenges.templates.PUBLIC_TRANSPORT_4.description', 'TRANSPORTATION', 4, 'DAYS_WITH_GROUPS', 4, '{"groups":["Bus","Rail and metro"]}'::jsonb, 20, true),
    ('VEG_5', 'challenges.templates.VEG_5.title', 'challenges.templates.VEG_5.description', 'FOOD', 5, 'DAYS_WITH_TYPES', 5, '{"types":["MEAL_VEGETARIAN","MEAL_VEGAN","MEAL_VEG_THALI"]}'::jsonb, 30, true),
    ('PLANT_BASED_3', 'challenges.templates.PLANT_BASED_3.title', 'challenges.templates.PLANT_BASED_3.description', 'FOOD', 3, 'DAYS_WITH_TYPES', 3, '{"types":["MEAL_VEGAN"]}'::jsonb, 40, true),
    ('LOG_5', 'challenges.templates.LOG_5.title', 'challenges.templates.LOG_5.description', NULL, 5, 'LOG_DAYS', 5, '{}'::jsonb, 50, true),
    ('LOG_7', 'challenges.templates.LOG_7.title', 'challenges.templates.LOG_7.description', NULL, 7, 'LOG_DAYS', 7, '{}'::jsonb, 60, true),
    ('TRANSPORT_BELOW_AVG', 'challenges.templates.TRANSPORT_BELOW_AVG.title', 'challenges.templates.TRANSPORT_BELOW_AVG.description', 'TRANSPORTATION', 1, 'WEEK_TOTAL_BELOW_OWN_AVERAGE', 1, '{"pct":90}'::jsonb, 70, true),
    ('ELECTRICITY_BELOW_AVG', 'challenges.templates.ELECTRICITY_BELOW_AVG.title', 'challenges.templates.ELECTRICITY_BELOW_AVG.description', 'ELECTRICITY', 1, 'WEEK_TOTAL_BELOW_OWN_AVERAGE', 1, '{"pct":90}'::jsonb, 80, true)
ON CONFLICT (code) DO UPDATE SET
    category = EXCLUDED.category,
    target_days = EXCLUDED.target_days,
    rule_type = EXCLUDED.rule_type,
    target = EXCLUDED.target,
    rule_params = EXCLUDED.rule_params,
    sort_order = EXCLUDED.sort_order,
    active = EXCLUDED.active;

INSERT INTO badges (code, name, description)
VALUES
    ('CHALLENGE_FIRST', 'First Weekly Challenge Completed', 'Completed your first weekly sustainability challenge.'),
    ('CHALLENGE_FIVE', 'Five Weekly Challenges Completed', 'Completed five weekly sustainability challenges.')
ON CONFLICT (code) DO NOTHING;
