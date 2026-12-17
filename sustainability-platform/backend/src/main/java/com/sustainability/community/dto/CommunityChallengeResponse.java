package com.sustainability.community.dto;

import com.sustainability.emission.entity.ActivityCategory;

import java.time.LocalDate;

public record CommunityChallengeResponse(
    Long templateId,
    String code,
    String title,
    String description,
    ActivityCategory category,
    int targetDays,
    LocalDate weekStart,
    String myStatus,
    Integer participantCount,
    Integer completedCount
) {}
