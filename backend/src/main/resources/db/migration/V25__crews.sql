-- V25__crews.sql
-- Privacy-first friend crews with aggregate-only sharing and weekly crew challenges

CREATE TABLE IF NOT EXISTS crews (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(40) NOT NULL,
    invite_code VARCHAR(8) NOT NULL UNIQUE,
    owner_id BIGINT NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS crew_members (
    id BIGSERIAL PRIMARY KEY,
    crew_id BIGINT NOT NULL REFERENCES crews(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    nickname VARCHAR(24) NOT NULL,
    share_totals BOOLEAN NOT NULL DEFAULT TRUE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_crew_members_crew_user UNIQUE (crew_id, user_id),
    CONSTRAINT uq_crew_members_crew_nickname UNIQUE (crew_id, nickname)
);

CREATE TABLE IF NOT EXISTS crew_challenges (
    id BIGSERIAL PRIMARY KEY,
    crew_id BIGINT NOT NULL REFERENCES crews(id) ON DELETE CASCADE,
    template_id BIGINT NOT NULL REFERENCES challenge_templates(id),
    week_start DATE NOT NULL,
    CONSTRAINT uq_crew_challenges_crew_week UNIQUE (crew_id, week_start)
);

CREATE INDEX IF NOT EXISTS idx_crew_members_user ON crew_members (user_id);
CREATE INDEX IF NOT EXISTS idx_crews_owner ON crews (owner_id);
