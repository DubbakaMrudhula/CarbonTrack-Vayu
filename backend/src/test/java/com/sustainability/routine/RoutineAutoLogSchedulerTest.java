package com.sustainability.routine;

import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.routine.entity.Routine;
import com.sustainability.routine.repository.RoutineRepository;
import com.sustainability.routine.scheduler.RoutineAutoLogScheduler;
import com.sustainability.routine.service.RoutineService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.SimpleTransactionStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RoutineAutoLogSchedulerTest {

    @Mock
    private RoutineRepository routineRepository;
    @Mock
    private EmissionFactorRepository emissionFactorRepository;
    @Mock
    private ActivityLogRepository activityLogRepository;
    @Mock
    private RoutineService routineService;
    @Mock
    private PlatformTransactionManager transactionManager;

    private RoutineAutoLogScheduler scheduler;

    @BeforeEach
    void setUp() {
        lenient().when(transactionManager.getTransaction(any(TransactionDefinition.class)))
            .thenAnswer(inv -> new SimpleTransactionStatus());
        scheduler = new RoutineAutoLogScheduler(
            routineRepository,
            emissionFactorRepository,
            activityLogRepository,
            routineService,
            new AppProperties(),
            transactionManager
        );
    }

    @Test
    void skipsDisabledUsersInactiveFactorsAndDuplicatesAndContinuesAfterFailure() {
        // 2026-11-16 is a Monday
        LocalDate monday = LocalDate.of(2026, 11, 16);

        User activeUser = User.builder().id(1L).email("u1@test").role(Role.USER).enabled(true).build();
        User disabledUser = User.builder().id(2L).email("u2@test").role(Role.USER).enabled(false).build();

        Routine disabledUserRoutine = Routine.builder().id(1L).user(disabledUser).activityType("METRO").unit("passenger-km")
            .quantity(new BigDecimal("10")).daysOfWeek("MON").active(true).autoLog(true).build();
        Routine inactiveFactorRoutine = Routine.builder().id(2L).user(activeUser).activityType("DEAD_MODE").unit("km")
            .quantity(new BigDecimal("5")).daysOfWeek("MON").active(true).autoLog(true).build();
        Routine failingRoutine = Routine.builder().id(3L).user(activeUser).activityType("BUS").unit("passenger-km")
            .quantity(new BigDecimal("8")).daysOfWeek("MON").active(true).autoLog(true).build();
        Routine goodRoutine = Routine.builder().id(4L).user(activeUser).activityType("METRO").unit("passenger-km")
            .quantity(new BigDecimal("12")).daysOfWeek("MON").active(true).autoLog(true).build();

        when(routineRepository.findByActiveTrueAndAutoLogTrue())
            .thenReturn(List.of(disabledUserRoutine, inactiveFactorRoutine, failingRoutine, goodRoutine));

        when(activityLogRepository.existsByRoutineIdAndLogDate(2L, monday)).thenReturn(false);
        when(activityLogRepository.existsByRoutineIdAndLogDate(3L, monday)).thenReturn(false);
        when(activityLogRepository.existsByRoutineIdAndLogDate(4L, monday)).thenReturn(false, true);

        EmissionFactor verifiedBus = EmissionFactor.builder()
            .category(ActivityCategory.TRANSPORTATION).activityType("BUS").unit("passenger-km")
            .active(true).verified(true).build();
        EmissionFactor verifiedMetro = EmissionFactor.builder()
            .category(ActivityCategory.TRANSPORTATION).activityType("METRO").unit("passenger-km")
            .active(true).verified(true).build();

        when(emissionFactorRepository.findByActivityTypeAndUnitAndActiveTrue("DEAD_MODE", "km"))
            .thenReturn(Optional.empty());
        when(emissionFactorRepository.findByActivityTypeAndUnitAndActiveTrue("BUS", "passenger-km"))
            .thenReturn(Optional.of(verifiedBus));
        when(emissionFactorRepository.findByActivityTypeAndUnitAndActiveTrue("METRO", "passenger-km"))
            .thenReturn(Optional.of(verifiedMetro));

        doThrow(new RuntimeException("Simulated DB glitch"))
            .when(routineService).logRoutineForDate(activeUser, failingRoutine, monday);

        int firstRun = scheduler.processAutoLogForDate(monday);
        assertEquals(1, firstRun);
        verify(routineService, times(1)).logRoutineForDate(activeUser, goodRoutine, monday);
        verify(routineService, never()).logRoutineForDate(eq(disabledUser), any(), any());

        // Second run is idempotent because goodRoutine is now already logged
        int secondRun = scheduler.processAutoLogForDate(monday);
        assertEquals(0, secondRun);
    }
}
