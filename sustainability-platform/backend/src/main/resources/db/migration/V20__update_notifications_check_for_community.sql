-- V20__update_notifications_check_for_community.sql
-- Allow COMMUNITY_NOTICE notifications when administrators moderate community profiles

ALTER TABLE notifications
    DROP CONSTRAINT IF EXISTS chk_notifications_type;

ALTER TABLE notifications
    ADD CONSTRAINT chk_notifications_type
    CHECK (type IN ('GOAL_OVER_TARGET', 'GOAL_ON_TRACK', 'GOAL_ACHIEVED', 'GOAL_FAILED', 'BADGE_EARNED', 'COMMUNITY_NOTICE'));
