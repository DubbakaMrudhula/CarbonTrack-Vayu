package com.sustainability.notification.service;

import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.goal.entity.Goal;
import com.sustainability.notification.dto.NotificationResponse;
import com.sustainability.notification.entity.Notification;
import com.sustainability.notification.entity.NotificationType;
import com.sustainability.notification.repository.NotificationRepository;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Optional;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    public NotificationService(
        NotificationRepository notificationRepository,
        UserRepository userRepository
    ) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
    }

    private User getAuthenticatedUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            throw new BadCredentialsException("No authenticated user in security context");
        }
        String email = auth.getName().toLowerCase().trim();
        return userRepository.findByEmail(email)
            .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found: " + email));
    }

    @Transactional
    public Optional<Notification> createNotification(
        User user,
        NotificationType type,
        String title,
        String body,
        Goal goal,
        String dedupeKey
    ) {
        if (dedupeKey != null && notificationRepository.existsByUserIdAndDedupeKey(user.getId(), dedupeKey)) {
            log.debug("Notification with dedupeKey '{}' already exists for user {}. Skipping.", dedupeKey, user.getId());
            return Optional.empty();
        }

        Notification notification = Notification.builder()
            .user(user)
            .type(type)
            .title(title)
            .body(body)
            .goal(goal)
            .dedupeKey(dedupeKey)
            .createdAt(Instant.now())
            .build();

        Notification saved = notificationRepository.save(notification);
        log.info("Created notification {} (type={}) for user {}", saved.getId(), type, user.getId());
        return Optional.of(saved);
    }

    @Transactional(readOnly = true)
    public Page<NotificationResponse> listNotifications(boolean unreadOnly, Pageable pageable) {
        User user = getAuthenticatedUser();
        Page<Notification> page = unreadOnly
            ? notificationRepository.findByUserIdAndReadAtIsNullOrderByCreatedAtDesc(user.getId(), pageable)
            : notificationRepository.findByUserIdOrderByCreatedAtDesc(user.getId(), pageable);

        return page.map(this::toResponse);
    }

    @Transactional
    public NotificationResponse markAsRead(Long id) {
        User user = getAuthenticatedUser();
        Notification notification = notificationRepository.findByIdAndUserId(id, user.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Notification not found with id: " + id));

        if (notification.getReadAt() == null) {
            notification.setReadAt(Instant.now());
            notificationRepository.save(notification);
        }

        return toResponse(notification);
    }

    @Transactional
    public int markAllAsRead() {
        User user = getAuthenticatedUser();
        return notificationRepository.markAllAsReadForUser(user.getId(), Instant.now());
    }

    @Transactional(readOnly = true)
    public long getUnreadCount() {
        User user = getAuthenticatedUser();
        return notificationRepository.countByUserIdAndReadAtIsNull(user.getId());
    }

    private NotificationResponse toResponse(Notification n) {
        return new NotificationResponse(
            n.getId(),
            n.getType(),
            n.getTitle(),
            n.getBody(),
            n.getGoal() != null ? n.getGoal().getId() : null,
            n.getReadAt(),
            n.getCreatedAt()
        );
    }
}

