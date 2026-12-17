-- V21__opt_in_all_users_community_profiles.sql
-- Default all existing USER accounts to opted-in leaderboard profiles while allowing anyone to opt out in Settings

UPDATE community_profiles cp
SET
    username = COALESCE(
        cp.username,
        CASE
            WHEN EXISTS (
                SELECT 1 FROM community_profiles cp2
                WHERE LOWER(cp2.username) = LOWER('member_' || cp.user_id)
                  AND cp2.id <> cp.id
            )
            THEN LEFT('u_' || cp.user_id || '_' || substr(md5(cp.user_id::text), 1, 4), 20)
            ELSE 'member_' || cp.user_id
        END
    ),
    leaderboard_opt_in = true,
    opted_in_at = COALESCE(cp.opted_in_at, CURRENT_TIMESTAMP),
    updated_at = CURRENT_TIMESTAMP
FROM users u
WHERE cp.user_id = u.id
  AND u.role = 'USER'
  AND cp.hidden_by_admin = false;

INSERT INTO community_profiles (
    user_id,
    username,
    leaderboard_opt_in,
    show_badges,
    show_habits,
    hidden_by_admin,
    opted_in_at,
    created_at,
    updated_at
)
SELECT
    u.id,
    CASE
        WHEN EXISTS (
            SELECT 1 FROM community_profiles cp2
            WHERE LOWER(cp2.username) = LOWER('member_' || u.id)
        )
        THEN LEFT('u_' || u.id || '_' || substr(md5(u.id::text), 1, 4), 20)
        ELSE 'member_' || u.id
    END,
    true,
    true,
    false,
    false,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM users u
WHERE u.role = 'USER'
  AND NOT EXISTS (
      SELECT 1 FROM community_profiles cp WHERE cp.user_id = u.id
  );
