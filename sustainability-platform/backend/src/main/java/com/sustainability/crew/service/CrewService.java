package com.sustainability.crew.service;

import com.sustainability.activity.entity.ActivityLog;
import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.challenge.entity.ChallengeTemplate;
import com.sustainability.challenge.repository.ChallengeTemplateRepository;
import com.sustainability.challenge.service.ChallengeEvaluator.ActivityEntry;
import com.sustainability.challenge.service.ChallengeEvaluator.RuleSpec;
import com.sustainability.common.RateLimiter;
import com.sustainability.config.AppProperties;
import com.sustainability.crew.dto.CrewDtos.CrewDetailDto;
import com.sustainability.crew.dto.CrewDtos.CrewMemberPublicDto;
import com.sustainability.crew.dto.CrewDtos.CrewSummaryDto;
import com.sustainability.crew.dto.CrewDtos.CrewWeekAggregateDto;
import com.sustainability.crew.dto.CrewDtos.CreateCrewRequest;
import com.sustainability.crew.dto.CrewDtos.JoinCrewRequest;
import com.sustainability.crew.dto.CrewDtos.RegenerateCodeDto;
import com.sustainability.crew.dto.CrewDtos.SetCrewChallengeRequest;
import com.sustainability.crew.dto.CrewDtos.UpdateMemberRequest;
import com.sustainability.crew.entity.Crew;
import com.sustainability.crew.entity.CrewChallenge;
import com.sustainability.crew.entity.CrewMember;
import com.sustainability.crew.repository.CrewChallengeRepository;
import com.sustainability.crew.repository.CrewMemberRepository;
import com.sustainability.crew.repository.CrewRepository;
import com.sustainability.crew.service.CrewAggregateService.MemberWeekInput;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.exception.ConflictException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.exception.TooManyRequestsException;
import com.sustainability.organization.service.CodeGenerator;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

@Service
public class CrewService {

    public static final int MAX_CREWS_PER_USER = 3;
    public static final int MAX_MEMBERS_PER_CREW = 20;
    public static final int INVITE_CODE_LENGTH = 8;
    private static final String GENERIC_JOIN_ERROR = "Invite code not found.";

    private final CrewRepository crewRepository;
    private final CrewMemberRepository crewMemberRepository;
    private final CrewChallengeRepository crewChallengeRepository;
    private final ChallengeTemplateRepository templateRepository;
    private final ActivityLogRepository activityLogRepository;
    private final UserRepository userRepository;
    private final CodeGenerator codeGenerator;
    private final RateLimiter rateLimiter;
    private final AppProperties appProperties;
    private final CrewAggregateService aggregateService = new CrewAggregateService();

    public CrewService(
        CrewRepository crewRepository,
        CrewMemberRepository crewMemberRepository,
        CrewChallengeRepository crewChallengeRepository,
        ChallengeTemplateRepository templateRepository,
        ActivityLogRepository activityLogRepository,
        UserRepository userRepository,
        CodeGenerator codeGenerator,
        RateLimiter rateLimiter,
        AppProperties appProperties
    ) {
        this.crewRepository = crewRepository;
        this.crewMemberRepository = crewMemberRepository;
        this.crewChallengeRepository = crewChallengeRepository;
        this.templateRepository = templateRepository;
        this.activityLogRepository = activityLogRepository;
        this.userRepository = userRepository;
        this.codeGenerator = codeGenerator;
        this.rateLimiter = rateLimiter;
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

    private LocalDate todayInZone() {
        return LocalDate.now(ZoneId.of(appProperties.getTimezone()));
    }

    private String generateUniqueInviteCode() {
        for (int attempt = 0; attempt < 25; attempt++) {
            String candidate = codeGenerator.randomInviteCode(INVITE_CODE_LENGTH);
            if (!crewRepository.existsByInviteCode(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Unable to allocate unique invite code.");
    }

    private CrewMember requireMembership(Long crewId, Long userId) {
        return crewMemberRepository.findByCrewIdAndUserId(crewId, userId)
            .orElseThrow(() -> new ResourceNotFoundException("Crew not found."));
    }

    private Crew requireOwner(Long crewId, Long userId) {
        CrewMember membership = requireMembership(crewId, userId);
        if (!membership.getCrew().getOwner().getId().equals(userId)) {
            throw new AccessDeniedException("Only the crew owner can perform this action.");
        }
        return membership.getCrew();
    }

    @Transactional(readOnly = true)
    public List<CrewSummaryDto> listMyCrews() {
        User user = getAuthenticatedUser();
        List<CrewMember> memberships = crewMemberRepository.findByUserIdOrderByJoinedAtAscIdAsc(user.getId());
        List<CrewSummaryDto> result = new ArrayList<>(memberships.size());
        for (CrewMember m : memberships) {
            Crew c = m.getCrew();
            boolean isOwner = c.getOwner().getId().equals(user.getId());
            int count = (int) crewMemberRepository.countByCrewId(c.getId());
            result.add(new CrewSummaryDto(
                c.getId(),
                c.getName(),
                count,
                isOwner,
                m.getNickname(),
                m.isShareTotals(),
                isOwner ? c.getInviteCode() : null
            ));
        }
        return result;
    }

    @Transactional
    public CrewDetailDto createCrew(CreateCrewRequest request) {
        User user = getAuthenticatedUser();
        if (crewMemberRepository.countByUserId(user.getId()) >= MAX_CREWS_PER_USER) {
            throw new ConflictException("You can belong to at most " + MAX_CREWS_PER_USER + " crews.");
        }

        Crew crew = Crew.builder()
            .name(request.name().trim())
            .inviteCode(generateUniqueInviteCode())
            .owner(user)
            .createdAt(Instant.now())
            .build();
        Crew savedCrew = crewRepository.save(crew);

        CrewMember member = CrewMember.builder()
            .crew(savedCrew)
            .user(user)
            .nickname(request.nickname().trim())
            .shareTotals(true)
            .joinedAt(Instant.now())
            .build();
        crewMemberRepository.save(member);

        return buildDetailDto(savedCrew, member, user.getId());
    }

    @Transactional
    public CrewDetailDto joinCrew(JoinCrewRequest request) {
        User user = getAuthenticatedUser();
        if (!rateLimiter.allowRequest("crew-join:" + user.getId(), 5, Duration.ofMinutes(1))) {
            throw new TooManyRequestsException(GENERIC_JOIN_ERROR);
        }

        String rawCode = request != null && request.inviteCode() != null ? request.inviteCode().trim().toUpperCase(Locale.ROOT) : "";
        String rawNick = request != null && request.nickname() != null ? request.nickname().trim() : "";

        if (rawCode.length() != INVITE_CODE_LENGTH || rawNick.length() < 2 || rawNick.length() > 24) {
            throw new ResourceNotFoundException(GENERIC_JOIN_ERROR);
        }

        Crew crew = crewRepository.findByInviteCode(rawCode)
            .orElseThrow(() -> new ResourceNotFoundException(GENERIC_JOIN_ERROR));

        if (crewMemberRepository.findByCrewIdAndUserId(crew.getId(), user.getId()).isPresent()
            || crewMemberRepository.countByUserId(user.getId()) >= MAX_CREWS_PER_USER
            || crewMemberRepository.countByCrewId(crew.getId()) >= MAX_MEMBERS_PER_CREW
            || crewMemberRepository.existsByCrewIdAndNicknameIgnoreCase(crew.getId(), rawNick)) {
            throw new ResourceNotFoundException(GENERIC_JOIN_ERROR);
        }

        CrewMember savedMember = crewMemberRepository.save(CrewMember.builder()
            .crew(crew)
            .user(user)
            .nickname(rawNick)
            .shareTotals(true)
            .joinedAt(Instant.now())
            .build());

        return buildDetailDto(crew, savedMember, user.getId());
    }

    @Transactional(readOnly = true)
    public CrewDetailDto getCrewDetail(Long crewId) {
        User user = getAuthenticatedUser();
        CrewMember me = requireMembership(crewId, user.getId());
        return buildDetailDto(me.getCrew(), me, user.getId());
    }

    @Transactional
    public CrewDetailDto updateMySettings(Long crewId, UpdateMemberRequest request) {
        User user = getAuthenticatedUser();
        CrewMember me = requireMembership(crewId, user.getId());

        if (request.nickname() != null && !request.nickname().isBlank()) {
            String trimmed = request.nickname().trim();
            if (trimmed.length() < 2 || trimmed.length() > 24) {
                throw new IllegalArgumentException("Nickname must be between 2 and 24 characters.");
            }
            if (crewMemberRepository.existsByCrewIdAndNicknameIgnoreCaseAndIdNot(crewId, trimmed, me.getId())) {
                throw new ConflictException("That nickname is already taken in this crew.");
            }
            me.setNickname(trimmed);
        }

        if (request.shareTotals() != null) {
            me.setShareTotals(request.shareTotals());
        }

        CrewMember saved = crewMemberRepository.save(me);
        return buildDetailDto(saved.getCrew(), saved, user.getId());
    }

    @Transactional
    public void leaveCrew(Long crewId) {
        User user = getAuthenticatedUser();
        CrewMember me = requireMembership(crewId, user.getId());
        removeMembershipAndTransferOwnership(me.getCrew(), me);
    }

    @Transactional
    public void removeMember(Long crewId, Long memberId) {
        User user = getAuthenticatedUser();
        requireOwner(crewId, user.getId());
        CrewMember target = crewMemberRepository.findByIdAndCrewId(memberId, crewId)
            .orElseThrow(() -> new ResourceNotFoundException("Crew member not found."));
        if (target.getUser().getId().equals(user.getId())) {
            throw new IllegalArgumentException("Use leave crew to step down as owner.");
        }
        crewMemberRepository.delete(target);
    }

    @Transactional
    public RegenerateCodeDto regenerateInviteCode(Long crewId) {
        User user = getAuthenticatedUser();
        Crew crew = requireOwner(crewId, user.getId());
        crew.setInviteCode(generateUniqueInviteCode());
        crewRepository.save(crew);
        return new RegenerateCodeDto(crew.getInviteCode(), Instant.now());
    }

    @Transactional
    public void deleteCrew(Long crewId) {
        User user = getAuthenticatedUser();
        Crew crew = requireOwner(crewId, user.getId());
        crewRepository.delete(crew);
    }

    @Transactional
    public CrewWeekAggregateDto setCrewChallenge(Long crewId, SetCrewChallengeRequest request) {
        User user = getAuthenticatedUser();
        Crew crew = requireOwner(crewId, user.getId());
        ChallengeTemplate template = templateRepository.findById(request.templateId())
            .filter(t -> Boolean.TRUE.equals(t.getActive()))
            .orElseThrow(() -> new ResourceNotFoundException("Challenge template not found."));

        LocalDate today = todayInZone();
        LocalDate weekStart = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        CrewChallenge cc = crewChallengeRepository.findByCrewIdAndWeekStart(crew.getId(), weekStart)
            .orElseGet(() -> CrewChallenge.builder().crew(crew).weekStart(weekStart).build());
        cc.setTemplate(template);
        crewChallengeRepository.save(cc);

        return getWeekAggregate(crewId, weekStart);
    }

    @Transactional(readOnly = true)
    public CrewWeekAggregateDto getWeekAggregate(Long crewId, LocalDate weekStartParam) {
        User user = getAuthenticatedUser();
        requireMembership(crewId, user.getId());

        LocalDate today = todayInZone();
        LocalDate effectiveDate = weekStartParam != null ? weekStartParam : today;
        LocalDate weekStart = effectiveDate.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate weekEnd = weekStart.plusDays(6);
        boolean finalizing = weekEnd.isBefore(today);

        Optional<CrewChallenge> ccOpt = crewChallengeRepository.findByCrewIdAndWeekStart(crewId, weekStart);
        RuleSpec challengeRule = ccOpt.map(cc -> RuleSpec.from(cc.getTemplate())).orElse(null);
        Long templateId = ccOpt.map(cc -> cc.getTemplate().getId()).orElse(null);
        String challengeCode = ccOpt.map(cc -> cc.getTemplate().getCode()).orElse(null);

        List<CrewMember> members = crewMemberRepository.findByCrewIdOrderByJoinedAtAscIdAsc(crewId);
        List<MemberWeekInput> inputs = new ArrayList<>(members.size());
        for (CrewMember m : members) {
            if (!m.isShareTotals()) {
                inputs.add(new MemberWeekInput(false, List.of(), List.of()));
                continue;
            }
            Long memberUserId = m.getUser().getId();
            List<ActivityEntry> entries = activityLogRepository
                .findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(memberUserId, weekStart, weekEnd)
                .stream()
                .map(ActivityEntry::from)
                .toList();
            List<BigDecimal> priorTotals = challengeRule != null
                && "WEEK_TOTAL_BELOW_OWN_AVERAGE".equals(challengeRule.ruleType())
                ? fetchMemberPriorTotals(memberUserId, weekStart, challengeRule.category())
                : List.of();
            inputs.add(new MemberWeekInput(true, entries, priorTotals));
        }

        return aggregateService.computeWeekAggregate(
            weekStart,
            weekEnd,
            inputs,
            challengeRule,
            templateId,
            challengeCode,
            appProperties.getChallenges().getAvgMinWeeksWithData(),
            appProperties.getChallenges().getAvgMinKg(),
            finalizing
        );
    }

    @Transactional
    public void handleAccountDeletion(User user) {
        if (user == null || user.getId() == null) return;
        List<CrewMember> memberships = crewMemberRepository.findByUserIdOrderByJoinedAtAscIdAsc(user.getId());
        for (CrewMember m : memberships) {
            removeMembershipAndTransferOwnership(m.getCrew(), m);
        }
    }

    private void removeMembershipAndTransferOwnership(Crew crew, CrewMember leavingMember) {
        boolean wasOwner = crew.getOwner().getId().equals(leavingMember.getUser().getId());
        List<CrewMember> remaining = crewMemberRepository.findByCrewIdOrderByJoinedAtAscIdAsc(crew.getId()).stream()
            .filter(cm -> !cm.getId().equals(leavingMember.getId()))
            .toList();

        crewMemberRepository.delete(leavingMember);
        crewMemberRepository.flush();

        if (remaining.isEmpty()) {
            crewRepository.delete(crew);
        } else if (wasOwner) {
            crew.setOwner(remaining.get(0).getUser());
            crewRepository.save(crew);
        }
    }

    private List<BigDecimal> fetchMemberPriorTotals(Long userId, LocalDate weekStart, ActivityCategory category) {
        int lookback = Math.max(4, appProperties.getChallenges().getAvgLookbackWeeks());
        List<ActivityLog> logs = activityLogRepository.findByUserIdAndLogDateBetweenOrderByLogDateAscIdAsc(
            userId, weekStart.minusWeeks(lookback), weekStart.minusDays(1)
        );
        List<BigDecimal> totals = new ArrayList<>(lookback);
        for (int i = lookback; i >= 1; i--) {
            LocalDate ws = weekStart.minusWeeks(i);
            LocalDate we = ws.plusDays(6);
            BigDecimal sum = BigDecimal.ZERO;
            for (ActivityLog l : logs) {
                if (!l.getLogDate().isBefore(ws) && !l.getLogDate().isAfter(we)
                    && (category == null || l.getCategory() == category)
                    && l.getEmissionKgCo2e() != null) {
                    sum = sum.add(l.getEmissionKgCo2e());
                }
            }
            totals.add(sum);
        }
        return totals;
    }

    private CrewDetailDto buildDetailDto(Crew crew, CrewMember me, Long currentUserId) {
        List<CrewMember> members = crewMemberRepository.findByCrewIdOrderByJoinedAtAscIdAsc(crew.getId());
        boolean isOwner = crew.getOwner().getId().equals(currentUserId);
        List<CrewMemberPublicDto> memberDtos = members.stream()
            .map(m -> new CrewMemberPublicDto(
                m.getId(),
                m.getNickname(),
                crew.getOwner().getId().equals(m.getUser().getId())
            ))
            .toList();

        return new CrewDetailDto(
            crew.getId(),
            crew.getName(),
            members.size(),
            isOwner,
            isOwner ? crew.getInviteCode() : null,
            me.getId(),
            me.getNickname(),
            me.isShareTotals(),
            memberDtos
        );
    }
}
