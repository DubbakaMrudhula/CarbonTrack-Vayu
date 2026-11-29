package com.sustainability.community.service;

import com.sustainability.analytics.listener.AnalyticsCacheEvictionListener;
import com.sustainability.badge.entity.UserBadge;
import com.sustainability.badge.repository.UserBadgeRepository;
import com.sustainability.common.RateLimiter;
import com.sustainability.community.dto.CommunityMeResponse;
import com.sustainability.community.dto.HabitDto;
import com.sustainability.community.dto.HabitTipDto;
import com.sustainability.community.dto.PublicBadgeDto;
import com.sustainability.community.dto.PublicProfileResponse;
import com.sustainability.community.dto.UpdateCommunityProfileRequest;
import com.sustainability.community.dto.UsernameAvailabilityResponse;
import com.sustainability.community.entity.CommunityProfile;
import com.sustainability.community.repository.CommunityProfileRepository;
import com.sustainability.config.AppProperties;
import com.sustainability.exception.ApiError;
import com.sustainability.exception.ConflictException;
import com.sustainability.exception.FieldValidationException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.exception.TooManyRequestsException;
import com.sustainability.leaderboard.dto.LeaderboardWindow;
import com.sustainability.leaderboard.service.LeaderboardCalculator;
import com.sustainability.leaderboard.service.LeaderboardService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.regex.Pattern;

@Service
public class CommunityService {

    private static final Pattern USERNAME_PATTERN = Pattern.compile("^[A-Za-z][A-Za-z0-9_-]{2,19}$");
    private static final DateTimeFormatter MEMBER_SINCE_FMT = DateTimeFormatter.ofPattern("yyyy-MM");

    private final CommunityProfileRepository profileRepository;
    private final UserRepository userRepository;
    private final UserBadgeRepository userBadgeRepository;
    private final ReservedUsernameService reservedUsernameService;
    private final RateLimiter rateLimiter;
    private final LeaderboardService leaderboardService;
    private final CommunityHabitService habitService;
    private final AnalyticsCacheEvictionListener cacheEvictionListener;
    private final AppProperties appProperties;

    public CommunityService(
        CommunityProfileRepository profileRepository,
        UserRepository userRepository,
        UserBadgeRepository userBadgeRepository,
        ReservedUsernameService reservedUsernameService,
        RateLimiter rateLimiter,
        LeaderboardService leaderboardService,
        CommunityHabitService habitService,
        AnalyticsCacheEvictionListener cacheEvictionListener,
        AppProperties appProperties
    ) {
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
        this.userBadgeRepository = userBadgeRepository;
        this.reservedUsernameService = reservedUsernameService;
        this.rateLimiter = rateLimiter;
        this.leaderboardService = leaderboardService;
        this.habitService = habitService;
        this.cacheEvictionListener = cacheEvictionListener;
        this.appProperties = appProperties;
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
    public CommunityMeResponse getMe() {
        User user = getAuthenticatedUser();
        CommunityProfile profile = getOrCreateProfile(user);
        return toMeResponse(profile);
    }

    @Transactional
    public CommunityMeResponse updateMe(UpdateCommunityProfileRequest request) {
        User user = getAuthenticatedUser();
        CommunityProfile profile = getOrCreateProfile(user);
        boolean wasOptedIn = profile.isLeaderboardOptIn();
        String existingUsername = profile.getUsername();

        String requestedUsername = request.username() != null ? request.username().trim() : null;
        if (requestedUsername != null && requestedUsername.isEmpty()) {
            requestedUsername = null;
        }

        if (requestedUsername != null && (existingUsername == null || !requestedUsername.equals(existingUsername))) {
            validateUsernameFormatAndReserved(requestedUsername);

            boolean isCaseOnlyChange = existingUsername != null && existingUsername.equalsIgnoreCase(requestedUsername);
            if (!isCaseOnlyChange && existingUsername != null && profile.getUsernameChangedAt() != null) {
                Instant nextAllowed = profile.getUsernameChangedAt()
                    .plus(appProperties.getCommunity().getUsernameCooldownDays(), ChronoUnit.DAYS);
                if (nextAllowed.isAfter(Instant.now())) {
                    LocalDate nextDate = nextAllowed.atZone(ZoneId.of(appProperties.getTimezone())).toLocalDate();
                    throw new ConflictException(
                        "You can change your username again on " + nextDate,
                        List.of(new ApiError.FieldErrorItem("username", "Username cooldown is active until " + nextDate))
                    );
                }
            }

            if (profileRepository.existsByUsernameIgnoreCaseAndUserIdNot(requestedUsername, user.getId())) {
                throw new ConflictException(
                    "That username is taken.",
                    List.of(new ApiError.FieldErrorItem("username", "That username is taken."))
                );
            }

            profile.setUsername(requestedUsername);
            profile.setUsernameChangedAt(Instant.now());
        }

        boolean optIn = request.leaderboardOptIn() != null ? request.leaderboardOptIn() : profile.isLeaderboardOptIn();
        boolean showBadges = request.showBadges() != null ? request.showBadges() : profile.isShowBadges();
        boolean showHabits = request.showHabits() != null ? request.showHabits() : (optIn && profile.isShowHabits());

        if (optIn) {
            if (profile.getUsername() == null) {
                throw new FieldValidationException(
                    "Choose a username before joining the leaderboard.",
                    List.of(new ApiError.FieldErrorItem("username", "Username is required to join the leaderboard."))
                );
            }
            if (!wasOptedIn && !Boolean.TRUE.equals(request.consentAccepted())) {
                throw new FieldValidationException(
                    "You must accept the community consent terms before opting in.",
                    List.of(new ApiError.FieldErrorItem("consentAccepted", "Consent must be accepted."))
                );
            }
            if (!wasOptedIn || profile.getOptedInAt() == null) {
                profile.setOptedInAt(Instant.now());
            }
        } else {
            if (Boolean.TRUE.equals(request.showHabits())) {
                throw new FieldValidationException(
                    "Habits can only be shown when opted into the leaderboard.",
                    List.of(new ApiError.FieldErrorItem("showHabits", "Opt into the leaderboard to share habits."))
                );
            }
            showHabits = false;
        }

        profile.setLeaderboardOptIn(optIn);
        profile.setShowBadges(showBadges);
        profile.setShowHabits(showHabits);

        CommunityProfile saved;
        try {
            saved = profileRepository.saveAndFlush(profile);
        } catch (DataIntegrityViolationException ex) {
            throw new ConflictException(
                "That username is taken.",
                List.of(new ApiError.FieldErrorItem("username", "That username is taken."))
            );
        }

        cacheEvictionListener.evictCommunityAndLeaderboardCaches();
        return toMeResponse(saved);
    }

    @Transactional(readOnly = true)
    public UsernameAvailabilityResponse checkUsernameAvailability(String candidate) {
        User user = getAuthenticatedUser();
        if (!rateLimiter.allowRequest("username-avail:" + user.getId(), 20, Duration.ofMinutes(1))) {
            throw new TooManyRequestsException("Too many username availability checks. Please wait a minute.");
        }

        String trimmed = candidate == null ? "" : candidate.trim();
        if (!isValidFormat(trimmed)) {
            return new UsernameAvailabilityResponse(false, "INVALID_FORMAT");
        }
        if (reservedUsernameService.containsReservedWord(trimmed)) {
            return new UsernameAvailabilityResponse(false, "RESERVED_WORD");
        }
        boolean taken = profileRepository.existsByUsernameIgnoreCaseAndUserIdNot(trimmed, user.getId());
        return taken
            ? new UsernameAvailabilityResponse(false, "TAKEN")
            : new UsernameAvailabilityResponse(true, null);
    }

    @Transactional(readOnly = true)
    public PublicProfileResponse getPublicProfile(String username, LocalDate date) {
        getAuthenticatedUser();
        if (username == null || username.isBlank()) {
            throw new ResourceNotFoundException("Profile not found.");
        }
        CommunityProfile profile = profileRepository.findByUsernameIgnoreCase(username.trim())
            .orElseThrow(() -> new ResourceNotFoundException("Profile not found."));

        User targetUser = profile.getUser();
        if (!profile.isLeaderboardOptIn()
            || profile.isHiddenByAdmin()
            || !targetUser.isEnabled()
            || targetUser.getRole() != Role.USER) {
            throw new ResourceNotFoundException("Profile not found.");
        }

        LocalDate effectiveDate = leaderboardService.resolveDate(date);
        LeaderboardCalculator.CalculationResult calc = leaderboardService.computeCalculation(
            LeaderboardWindow.LAST_30_DAYS, effectiveDate
        );

        LeaderboardCalculator.RankedParticipant rankedEntry = calc.allRanked().stream()
            .filter(r -> r.userId().equals(targetUser.getId()))
            .findFirst()
            .orElseThrow(() -> new ResourceNotFoundException("Profile not found."));

        List<PublicBadgeDto> badges = List.of();
        if (profile.isShowBadges()) {
            List<UserBadge> ubs = userBadgeRepository.findByUserId(targetUser.getId());
            badges = ubs.stream()
                .map(ub -> new PublicBadgeDto(
                    ub.getBadge().getCode(),
                    ub.getBadge().getName(),
                    ub.getBadge().getDescription(),
                    ub.getAwardedAt()
                ))
                .toList();
        }

        List<HabitDto> habits = List.of();
        List<HabitTipDto> tips = List.of();
        if (profile.isShowHabits()) {
            habits = habitService.computeHabits(targetUser.getId(), effectiveDate);
            tips = habitService.findTipsForHabits(habits);
        }

        ZoneId zone = ZoneId.of(appProperties.getTimezone());
        String memberSince = targetUser.getCreatedAt() != null
            ? targetUser.getCreatedAt().atZone(zone).toLocalDate().format(MEMBER_SINCE_FMT)
            : LocalDate.now(zone).format(MEMBER_SINCE_FMT);

        return new PublicProfileResponse(
            profile.getUsername(),
            memberSince,
            rankedEntry.rank(),
            rankedEntry.avgKgPerLoggedDay(),
            badges,
            rankedEntry.strengths(),
            habits,
            tips
        );
    }

    public CommunityProfile getOrCreateProfile(User user) {
        return profileRepository.findByUserId(user.getId())
            .orElseGet(() -> profileRepository.save(buildDefaultProfile(user, profileRepository)));
    }

    public static CommunityProfile buildDefaultProfile(User user, CommunityProfileRepository profileRepository) {
        boolean optInDefault = user.getRole() == Role.USER;
        String defaultUsername = optInDefault ? resolveDefaultUsername(user.getId(), profileRepository) : null;
        return CommunityProfile.builder()
            .user(user)
            .username(defaultUsername)
            .leaderboardOptIn(optInDefault)
            .showBadges(true)
            .showHabits(false)
            .hiddenByAdmin(false)
            .optedInAt(optInDefault ? Instant.now() : null)
            .build();
    }

    private static String resolveDefaultUsername(Long userId, CommunityProfileRepository profileRepository) {
        if (userId == null) {
            return null;
        }
        String candidate = "member_" + userId;
        if (candidate.length() > 20) {
            candidate = "u_" + userId;
        }
        if (candidate.length() > 20) {
            candidate = candidate.substring(0, 20);
        }
        if (profileRepository.existsByUsernameIgnoreCase(candidate)) {
            String suffix = "_" + Long.toHexString(System.nanoTime() & 0xFFFF);
            String base = ("u_" + userId);
            int maxBase = 20 - suffix.length();
            if (base.length() > maxBase) {
                base = base.substring(0, Math.max(1, maxBase));
            }
            candidate = base + suffix;
        }
        return candidate;
    }

    public boolean isValidFormat(String username) {
        if (username == null || username.contains("@")) {
            return false;
        }
        return USERNAME_PATTERN.matcher(username).matches();
    }

    public void validateUsernameFormatAndReserved(String username) {
        if (!isValidFormat(username)) {
            throw new FieldValidationException(
                "Username must be 3 to 20 characters, start with a letter, and use only letters, numbers, underscores or hyphens.",
                List.of(new ApiError.FieldErrorItem("username", "Invalid username format."))
            );
        }
        if (reservedUsernameService.containsReservedWord(username)) {
            throw new FieldValidationException(
                "That username includes a reserved word and cannot be used.",
                List.of(new ApiError.FieldErrorItem("username", "Username contains a reserved word."))
            );
        }
    }

    private CommunityMeResponse toMeResponse(CommunityProfile profile) {
        LocalDate nextChangeDate = null;
        if (profile.getUsername() != null && profile.getUsernameChangedAt() != null) {
            Instant nextAllowed = profile.getUsernameChangedAt()
                .plus(appProperties.getCommunity().getUsernameCooldownDays(), ChronoUnit.DAYS);
            if (nextAllowed.isAfter(Instant.now())) {
                nextChangeDate = nextAllowed.atZone(ZoneId.of(appProperties.getTimezone())).toLocalDate();
            }
        }
        return new CommunityMeResponse(
            profile.getUsername(),
            profile.isLeaderboardOptIn(),
            profile.isShowBadges(),
            profile.isShowHabits(),
            profile.isHiddenByAdmin(),
            profile.getHiddenReason(),
            profile.getOptedInAt(),
            profile.getUsernameChangedAt(),
            nextChangeDate
        );
    }
}
