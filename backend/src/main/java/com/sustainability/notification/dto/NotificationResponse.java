package com.sustainability.notification.dto;

import com.sustainability.notification.entity.NotificationType;

import java.time.Instant;

public record NotificationResponse(
    Long id,
    NotificationType type,
    String title,
    String body,
    Long goalId,
    Instant readAt,
    Instant createdAt
) {}

