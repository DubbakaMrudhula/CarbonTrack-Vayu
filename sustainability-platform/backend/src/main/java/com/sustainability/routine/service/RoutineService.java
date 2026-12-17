package com.sustainability.routine.service;

import com.sustainability.activity.dto.ActivityRequest;
import com.sustainability.activity.dto.ActivityResponse;
import com.sustainability.activity.entity.ActivitySource;
import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.activity.service.ActivityService;
import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.exception.ConflictException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.routine.dto.RoutineRequest;
import com.sustainability.routine.dto.RoutineResponse;
import com.sustainability.routine.entity.Routine;
import com.sustainability.routine.repository.RoutineRepository;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Service
public class RoutineService {

    private static final List<String> ORDERED_DAYS = List.of("MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN");
    private static final Map<String, DayOfWeek> DAY_MAP = Map.of(
        "MON", DayOfWeek.MONDAY,
        "TUE", DayOfWeek.TUESDAY,
        "WED", DayOfWeek.WEDNESDAY,
        "THU", DayOfWeek.THURSDAY,
        "FRI", DayOfWeek.FRIDAY,
        "SAT", DayOfWeek.SATURDAY,
        "SUN", DayOfWeek.SUNDAY
    );

    private final RoutineRepository routineRepository;
    private final EmissionFactorRepository emissionFactorRepository;
    private final ActivityLogRepository activityLogRepository;
    private final ActivityService activityService;
    private final UserRepository userRepository;
    private final AppProperties appProperties;

    public RoutineService(
        RoutineRepository routineRepository,
        EmissionFactorRepository emissionFactorRepository,
        ActivityLogRepository activityLogRepository,
        ActivityService activityService,
        UserRepository userRepository,
        AppProperties appProperties
    ) {
        this.routineRepository = routineRepository;
        this.emissionFactorRepository = emissionFactorRepository;
        this.activityLogRepository = activityLogRepository;
        this.activityService = activityService;
        this.userRepository = userRepository;
        this.appProperties = appProperties;
    }

    public ZoneId getAppZone() {
        String tz = appProperties.getTimezone();
        return (tz != null && !tz.isBlank()) ? ZoneId.of(tz.trim()) : ZoneId.of("Asia/Kolkata");
    }

    public LocalDate todayInAppZone() {
        return LocalDate.now(getAppZone());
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

    @Transactional(readOnly = true)
    public List<RoutineResponse> listRoutines() {
        User user = getAuthenticatedUser();
        LocalDate today = todayInAppZone();
        return routineRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
            .map(r -> toResponse(r, today))
            .toList();
    }

    @Transactional
    public RoutineResponse createRoutine(RoutineRequest request) {
        User user = getAuthenticatedUser();
        int maxPerUser = Math.max(1, appProperties.getRoutines().getMaxPerUser());
        if (routineRepository.countByUserId(user.getId()) >= maxPerUser) {
            throw new IllegalArgumentException("You can create at most " + maxPerUser + " routines.");
        }

        EmissionFactor factor = validateAndResolveFactor(request);
        String normalizedDays = normalizeDays(request.daysOfWeek());

        Routine routine = Routine.builder()
            .user(user)
            .name(request.name().trim())
            .activityType(factor.getActivityType())
            .unit(factor.getUnit())
            .quantity(request.quantity())
            .daysOfWeek(normalizedDays)
            .autoLog(Boolean.TRUE.equals(request.autoLog()))
            .active(true)
            .build();

        Routine saved = routineRepository.save(routine);
        return toResponse(saved, todayInAppZone());
    }

    @Transactional
    public RoutineResponse updateRoutine(Long id, RoutineRequest request) {
        User user = getAuthenticatedUser();
        Routine routine = routineRepository.findByIdAndUserId(id, user.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Routine not found with id: " + id));

        EmissionFactor factor = validateAndResolveFactor(request);
        String normalizedDays = normalizeDays(request.daysOfWeek());

        routine.setName(request.name().trim());
        routine.setActivityType(factor.getActivityType());
        routine.setUnit(factor.getUnit());
        routine.setQuantity(request.quantity());
        routine.setDaysOfWeek(normalizedDays);
        routine.setAutoLog(Boolean.TRUE.equals(request.autoLog()));

        Routine saved = routineRepository.save(routine);
        return toResponse(saved, todayInAppZone());
    }

    @Transactional
    public RoutineResponse toggleActive(Long id, boolean active) {
        User user = getAuthenticatedUser();
        Routine routine = routineRepository.findByIdAndUserId(id, user.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Routine not found with id: " + id));

        routine.setActive(active);
        Routine saved = routineRepository.save(routine);
        return toResponse(saved, todayInAppZone());
    }

    @Transactional
    public void deleteRoutine(Long id) {
        User user = getAuthenticatedUser();
        Routine routine = routineRepository.findByIdAndUserId(id, user.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Routine not found with id: " + id));
        routineRepository.delete(routine);
    }

    @Transactional
    public ActivityResponse logRoutineNow(Long id, LocalDate date) {
        User user = getAuthenticatedUser();
        Routine routine = routineRepository.findByIdAndUserId(id, user.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Routine not found with id: " + id));

        LocalDate today = todayInAppZone();
        LocalDate targetDate = (date != null) ? date : today;
        if (targetDate.isAfter(today)) {
            throw new IllegalArgumentException("Log date cannot be in the future.");
        }

        return logRoutineForDate(user, routine, targetDate);
    }

    public ActivityResponse logRoutineForDate(User user, Routine routine, LocalDate targetDate) {
        if (activityLogRepository.existsByRoutineIdAndLogDate(routine.getId(), targetDate)) {
            throw new ConflictException("This routine is already logged for that date.");
        }

        EmissionFactor factor = emissionFactorRepository
            .findByActivityTypeAndUnitAndActiveTrue(routine.getActivityType(), routine.getUnit())
            .filter(EmissionFactor::isVerified)
            .orElseThrow(() -> new IllegalArgumentException("This activity type is not available right now."));

        ActivityRequest actReq = ActivityRequest.builder()
            .category(factor.getCategory())
            .activityType(factor.getActivityType())
            .quantity(routine.getQuantity())
            .unit(factor.getUnit())
            .logDate(targetDate)
            .notes(routine.getName())
            .source(ActivitySource.ROUTINE)
            .build();

        return activityService.createActivityForUser(user, actReq, ActivitySource.ROUTINE, routine.getId());
    }

    private EmissionFactor validateAndResolveFactor(RoutineRequest request) {
        String type = request.activityType() == null ? "" : request.activityType().trim();
        String unit = request.unit() == null ? "" : request.unit().trim();
        EmissionFactor factor = emissionFactorRepository
            .findByActivityTypeAndUnitAndActiveTrue(type, unit)
            .orElseThrow(() -> new IllegalArgumentException(
                "No active emission factor found for activity type " + type + " and unit " + unit
            ));

        if (factor.getMaxQuantity() != null && request.quantity().compareTo(factor.getMaxQuantity()) > 0) {
            throw new IllegalArgumentException(
                "Quantity exceeds the maximum allowed value of " + factor.getMaxQuantity().stripTrailingZeros().toPlainString() + " " + factor.getUnit()
            );
        }
        return factor;
    }

    public String normalizeDays(List<String> days) {
        if (days == null || days.isEmpty()) {
            throw new IllegalArgumentException("Select at least one weekday.");
        }
        Set<String> validSet = new LinkedHashSet<>();
        for (String d : days) {
            if (d == null) continue;
            String upper = d.trim().toUpperCase(Locale.ROOT);
            if (!DAY_MAP.containsKey(upper)) {
                throw new IllegalArgumentException("Invalid weekday: " + d);
            }
            validSet.add(upper);
        }
        if (validSet.isEmpty()) {
            throw new IllegalArgumentException("Select at least one weekday.");
        }
        List<String> ordered = ORDERED_DAYS.stream().filter(validSet::contains).toList();
        return String.join(",", ordered);
    }

    public static List<String> parseDays(String csv) {
        if (csv == null || csv.isBlank()) return List.of();
        List<String> list = new ArrayList<>();
        for (String part : csv.split(",")) {
            String trimmed = part.trim().toUpperCase(Locale.ROOT);
            if (DAY_MAP.containsKey(trimmed)) {
                list.add(trimmed);
            }
        }
        return list;
    }

    public static boolean isDueOnDate(String daysCsv, LocalDate date) {
        DayOfWeek dow = date.getDayOfWeek();
        for (String code : parseDays(daysCsv)) {
            if (DAY_MAP.get(code) == dow) {
                return true;
            }
        }
        return false;
    }

    public static LocalDate computeNextDueDate(String daysCsv, LocalDate today, boolean loggedToday) {
        List<String> codes = parseDays(daysCsv);
        if (codes.isEmpty()) return null;
        int startOffset = loggedToday ? 1 : 0;
        for (int i = startOffset; i < startOffset + 7; i++) {
            LocalDate candidate = today.plusDays(i);
            if (isDueOnDate(daysCsv, candidate)) {
                return candidate;
            }
        }
        return null;
    }

    private RoutineResponse toResponse(Routine routine, LocalDate today) {
        Optional<EmissionFactor> factorOpt = emissionFactorRepository
            .findByActivityTypeAndUnit(routine.getActivityType(), routine.getUnit());

        EmissionFactor factor = factorOpt.orElse(null);
        boolean factorAvailable = factor != null && factor.isActive() && factor.isVerified();
        boolean loggedToday = activityLogRepository.existsByRoutineIdAndLogDate(routine.getId(), today);
        boolean dueToday = routine.isActive() && isDueOnDate(routine.getDaysOfWeek(), today);
        LocalDate nextDueDate = routine.isActive()
            ? computeNextDueDate(routine.getDaysOfWeek(), today, loggedToday)
            : null;

        return new RoutineResponse(
            routine.getId(),
            routine.getName(),
            factor != null ? factor.getCategory() : null,
            routine.getActivityType(),
            factor != null ? factor.getDisplayName() : routine.getActivityType(),
            factor != null ? factor.getDisplayNameHi() : null,
            factor != null ? factor.getDisplayNameTe() : null,
            routine.getUnit(),
            routine.getQuantity(),
            parseDays(routine.getDaysOfWeek()),
            routine.isAutoLog(),
            routine.isActive(),
            factorAvailable,
            nextDueDate,
            dueToday,
            loggedToday,
            routine.getCreatedAt()
        );
    }
}
