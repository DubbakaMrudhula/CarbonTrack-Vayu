package com.sustainability.activity;

import com.sustainability.activity.dto.ActivityRequest;
import com.sustainability.activity.dto.ActivityResponse;
import com.sustainability.activity.entity.ActivityLog;
import com.sustainability.activity.entity.ActivitySource;
import com.sustainability.activity.mapper.ActivityMapper;
import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.activity.service.ActivityService;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.service.EmissionCalculator;
import com.sustainability.emission.service.EmissionFactorService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ActivityIdempotencyTest {

    @Mock
    private ActivityLogRepository activityLogRepository;
    @Mock
    private EmissionFactorService emissionFactorService;
    @Mock
    private EmissionCalculator emissionCalculator;
    @Mock
    private UserRepository userRepository;
    @Mock
    private ActivityMapper activityMapper;
    @Mock
    private ApplicationEventPublisher eventPublisher;

    private ActivityService activityService;
    private User user;

    @BeforeEach
    void setUp() {
        activityService = new ActivityService(
            activityLogRepository,
            emissionFactorService,
            emissionCalculator,
            userRepository,
            activityMapper,
            eventPublisher
        );
        user = User.builder().id(5L).email("sync@vayu.test").name("Sync").role(Role.USER).enabled(true).build();
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("sync@vayu.test", "n/a")
        );
        when(userRepository.findByEmail("sync@vayu.test")).thenReturn(Optional.of(user));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void duplicateClientRequestIdReturnsExistingActivityAsReplayWithoutSavingAgain() {
        UUID reqId = UUID.randomUUID();
        ActivityLog existing = ActivityLog.builder()
            .id(77L)
            .user(user)
            .category(ActivityCategory.TRANSPORTATION)
            .activityType("METRO")
            .quantity(new BigDecimal("10"))
            .unit("passenger-km")
            .emissionKgCo2e(new BigDecimal("0.3000"))
            .logDate(LocalDate.now())
            .source(ActivitySource.OFFLINE_SYNC)
            .clientRequestId(reqId)
            .build();

        ActivityResponse mapped = ActivityResponse.builder()
            .id(77L)
            .category(ActivityCategory.TRANSPORTATION)
            .activityType("METRO")
            .source(ActivitySource.OFFLINE_SYNC)
            .build();

        when(activityLogRepository.findByUserIdAndClientRequestId(5L, reqId))
            .thenReturn(Optional.of(existing));
        when(activityMapper.toResponse(existing)).thenReturn(mapped);

        ActivityRequest req = ActivityRequest.builder()
            .category(ActivityCategory.TRANSPORTATION)
            .activityType("METRO")
            .quantity(new BigDecimal("10"))
            .unit("passenger-km")
            .logDate(LocalDate.now())
            .clientRequestId(reqId)
            .source(ActivitySource.OFFLINE_SYNC)
            .build();

        ActivityResponse response = activityService.createActivity(req);

        assertEquals(77L, response.getId());
        assertTrue(response.isIdempotentReplay());
        verify(activityLogRepository, never()).save(any());
        verify(eventPublisher, never()).publishEvent(any());
    }
}
