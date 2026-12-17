-- V18__create_community_profiles.sql
-- Create community profiles table for public pseudonymous leaderboard opt-in, privacy flags, and admin moderation

CREATE TABLE community_profiles (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    username VARCHAR(20) NULL,
    leaderboard_opt_in BOOLEAN NOT NULL DEFAULT false,
    show_badges BOOLEAN NOT NULL DEFAULT true,
    show_habits BOOLEAN NOT NULL DEFAULT false,
    hidden_by_admin BOOLEAN NOT NULL DEFAULT false,
    hidden_reason VARCHAR(200) NULL,
    username_changed_at TIMESTAMPTZ NULL,
    opted_in_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_community_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX uq_community_profiles_username_lower
    ON community_profiles (LOWER(username))
    WHERE username IS NOT NULL;

CREATE INDEX idx_community_profiles_visibility
    ON community_profiles (leaderboard_opt_in, hidden_by_admin);
