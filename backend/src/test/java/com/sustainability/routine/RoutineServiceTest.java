package com.sustainability.routine;

import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.activity.service.ActivityService;
import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.exception.ConflictException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.routine.dto.RoutineRequest;
import com.sustainability.routine.entity.Routine;
import com.sustainability.routine.repository.RoutineRepository;
import com.sustainability.routine.service.RoutineService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RoutineServiceTest {

    @Mock
    private RoutineRepository routineRepository;
    @Mock
    private EmissionFactorRepository emissionFactorRepository;
    @Mock
    private ActivityLogRepository activityLogRepository;
    @Mock
    private ActivityService activityService;
    @Mock
    private UserRepository userRepository;

    private RoutineService service;
    private User user;

    @BeforeEach
    void setUp() {
        AppProperties props = new AppProperties();
        props.setTimezone("Asia/Kolkata");
        props.getRoutines().setMaxPerUser(20);
        service = new RoutineService(
            routineRepository,
            emissionFactorRepository,
            activityLogRepository,
            activityService,
            userRepository,
            props
        );

        user = User.builder()
            .id(10L)
            .email("asha@vayu.test")
            .name("Asha")
            .role(Role.USER)
            .enabled(true)
            .build();

        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("asha@vayu.test", "n/a")
        );
        when(userRepository.findByEmail("asha@vayu.test")).thenReturn(Optional.of(user));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void rejectsCreatingMoreThanMaxRoutines() {
        when(routineRepository.countByUserId(10L)).thenReturn(20L);
        RoutineRequest req = new RoutineRequest("Commute", "CAR_PETROL", "km", new BigDecimal("10"), List.of("MON"), false);

        assertThrows(IllegalArgumentException.class, () -> service.createRoutine(req));
    }

    @Test
    void enforcesOwnershipWith404() {
        when(routineRepository.findByIdAndUserId(99L, 10L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.deleteRoutine(99L));
        assertThrows(ResourceNotFoundException.class, () -> service.toggleActive(99L, false));
    }

    @Test
    void rejectsDuplicateDateWithConflict() {
        Routine routine = Routine.builder()
            .id(5L)
            .user(user)
            .name("Office metro")
            .activityType("METRO")
            .unit("passenger-km")
            .quantity(new BigDecimal("12"))
            .daysOfWeek("MON,TUE")
            .active(true)
            .build();
        LocalDate today = service.todayInAppZone();
        when(routineRepository.findByIdAndUserId(5L, 10L)).thenReturn(Optional.of(routine));
        when(activityLogRepository.existsByRoutineIdAndLogDate(5L, today)).thenReturn(true);

        assertThrows(ConflictException.class, () -> service.logRoutineNow(5L, today));
    }

    @Test
    void blocksManualLogWhenFactorIsInactiveOrUnverified() {
        Routine routine = Routine.builder()
            .id(6L)
            .user(user)
            .name("Old bus")
            .activityType("OLD_BUS")
            .unit("km")
            .quantity(new BigDecimal("8"))
            .daysOfWeek("MON")
            .active(true)
            .build();
        LocalDate today = service.todayInAppZone();
        when(routineRepository.findByIdAndUserId(6L, 10L)).thenReturn(Optional.of(routine));
        when(activityLogRepository.existsByRoutineIdAndLogDate(6L, today)).thenReturn(false);
        when(emissionFactorRepository.findByActivityTypeAndUnitAndActiveTrue("OLD_BUS", "km"))
            .thenReturn(Optional.of(EmissionFactor.builder()
                .category(ActivityCategory.TRANSPORTATION)
                .activityType("OLD_BUS")
                .unit("km")
                .active(true)
                .verified(false)
                .build()));

        assertThrows(IllegalArgumentException.class, () -> service.logRoutineNow(6L, today));
    }
}
