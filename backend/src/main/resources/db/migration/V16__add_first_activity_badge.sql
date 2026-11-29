-- V16__add_first_activity_badge.sql
-- Seed an instant Day-1 badge awarded as soon as a user logs their first carbon activity

INSERT INTO badges (code, name, description)
VALUES (
    'FIRST_ACTIVITY',
    'First Activity Logged',
    'Logged your first carbon-tracked activity to kick off your sustainability journey'
)
ON CONFLICT (code) DO NOTHING;
