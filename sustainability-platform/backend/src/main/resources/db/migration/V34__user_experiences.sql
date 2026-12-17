CREATE TABLE IF NOT EXISTS user_experiences (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    author_name VARCHAR(120) NOT NULL,
    author_role VARCHAR(80),
    headline VARCHAR(140) NOT NULL,
    story TEXT NOT NULL,
    rating INT NOT NULL DEFAULT 5,
    impact_highlight VARCHAR(140),
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_user_experiences_status_rating
    ON user_experiences (status, rating DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_experiences_user_id
    ON user_experiences (user_id, created_at DESC);
