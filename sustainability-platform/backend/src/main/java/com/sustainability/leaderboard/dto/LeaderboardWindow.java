package com.sustainability.leaderboard.dto;

public enum LeaderboardWindow {
    LAST_7_DAYS(7),
    LAST_30_DAYS(30);

    private final int days;

    LeaderboardWindow(int days) {
        this.days = days;
    }

    public int getDays() {
        return days;
    }
}
