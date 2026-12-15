package com.sustainability.organization.service;

import com.sustainability.common.RateLimiter;
import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.exception.ApiError;
import com.sustainability.exception.ConflictException;
import com.sustainability.exception.FieldValidationException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.exception.TooManyRequestsException;
import com.sustainability.organization.dto.JoinOrganizationRequest;
import com.sustainability.organization.dto.OrgCategoryBreakdownDto;
import com.sustainability.organization.dto.OrgEmployeeRowDto;
import com.sustainability.organization.dto.OrgMemberSummaryDto;
import com.sustainability.organization.dto.OrgTrendPointDto;
import com.sustainability.organization.dto.OrganizationDashboardResponse;
import com.sustainability.organization.dto.OrganizationMineResponse;
import com.sustainability.organization.dto.UpdateOrgMemberRequest;
import com.sustainability.organization.entity.Organization;
import com.sustainability.organization.entity.OrganizationMember;
import com.sustainability.organization.entity.OrganizationRole;
import com.sustainability.organization.repository.OrganizationMemberRepository;
import com.sustainability.organization.repository.OrganizationRepository;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

@Service
public class OrganizationService {

    private final OrganizationRepository organizationRepository;
    private final OrganizationMemberRepository memberRepository;
    private final UserRepository userRepository;
    private final RateLimiter rateLimiter;
    private final CodeGenerator codeGenerator;
    private final AppProperties appProperties;

    public OrganizationService(
        OrganizationRepository organizationRepository,
        OrganizationMemberRepository memberRepository,
        UserRepository userRepository,
        RateLimiter rateLimiter,
        CodeGenerator codeGenerator,
        AppProperties appProperties
    ) {
        this.organizationRepository = organizationRepository;
        this.memberRepository = memberRepository;
        this.userRepository = userRepository;
        this.rateLimiter = rateLimiter;
        this.codeGenerator = codeGenerator;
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

    @Transactional(readOnly = true)
    public Optional<OrganizationMineResponse> getMine() {
        User user = getAuthenticatedUser();
        return memberRepository.findByUserIdWithOrganization(user.getId())
            .map(m -> toMineResponse(m, memberRepository.countByOrganizationId(m.getOrganization().getId())));
    }

    @Transactional
    public OrganizationMineResponse join(JoinOrganizationRequest request) {
        User user = getAuthenticatedUser();
        if (!rateLimiter.allowRequest("org-join:" + user.getId(), 5, Duration.ofMinutes(1))) {
            throw new TooManyRequestsException("Too many invite code attempts. Please try again in a minute.");
        }

        if (!Boolean.TRUE.equals(request.consentAccepted())) {
            throw new FieldValidationException(
                "You must accept organization sharing consent before joining.",
                List.of(new ApiError.FieldErrorItem("consentAccepted", "Consent must be accepted."))
            );
        }

        String displayName = validateDisplayName(request.displayName());
        String code = request.inviteCode() != null ? request.inviteCode().trim().toUpperCase(Locale.ROOT) : "";

        if (code.isEmpty() || memberRepository.existsByUserId(user.getId())) {
            throw new ResourceNotFoundException("Invite code not found.");
        }

        OrganizationRole matchedRole = null;
        Organization org = organizationRepository.findByMemberInviteCode(code).orElse(null);
        if (org != null) {
            matchedRole = OrganizationRole.MEMBER;
        } else {
            org = organizationRepository.findByManagerInviteCode(code).orElse(null);
            if (org != null) {
                matchedRole = OrganizationRole.MANAGER;
            }
        }

        if (org == null || matchedRole == null) {
            throw new ResourceNotFoundException("Invite code not found.");
        }
        if (!"VERIFIED".equalsIgnoreCase(org.getVerificationStatus())) {
            throw new ConflictException(
                "This organization has not completed Admin document verification yet and cannot accept new members."
            );
        }

        Instant now = Instant.now();
        OrganizationMember member = OrganizationMember.builder()
            .organization(org)
            .user(user)
            .role(matchedRole)
            .displayName(displayName)
            .shareWithOrg(true)
            .consentAt(now)
            .consentVersion(appProperties.getOrg().getConsentVersion())
            .joinedAt(now)
            .build();

        OrganizationMember saved = memberRepository.save(member);
        long count = memberRepository.countByOrganizationId(org.getId());
        return toMineResponse(saved, count);
    }

    @Transactional
    public OrganizationMineResponse updateMe(UpdateOrgMemberRequest request) {
        User user = getAuthenticatedUser();
        OrganizationMember member = memberRepository.findByUserIdWithOrganization(user.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Organization membership not found."));

        if (request.displayName() != null) {
            member.setDisplayName(validateDisplayName(request.displayName()));
        }
        if (request.shareWithOrg() != null) {
            member.setShareWithOrg(request.shareWithOrg());
        }

        OrganizationMember saved = memberRepository.save(member);
        long count = memberRepository.countByOrganizationId(saved.getOrganization().getId());
        return toMineResponse(saved, count);
    }

    @Transactional
    public void leaveOrganization() {
        User user = getAuthenticatedUser();
        OrganizationMember member = memberRepository.findByUserId(user.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Organization membership not found."));
        memberRepository.delete(member);
    }

    @Transactional(readOnly = true)
    public List<OrgMemberSummaryDto> listMembers() {
        OrganizationMember caller = requireManager();
        return memberRepository.findByOrganizationIdOrderByDisplayNameAscIdAsc(caller.getOrganization().getId()).stream()
            .map(m -> new OrgMemberSummaryDto(m.getId(), m.getDisplayName(), m.getRole(), m.isShareWithOrg(), m.getJoinedAt()))
            .toList();
    }

    @Transactional
    public void removeMember(Long memberId) {
        OrganizationMember caller = requireManager();
        if (caller.getId().equals(memberId)) {
            throw new FieldValidationException(
                "Use leave organization to remove your own membership.",
                List.of(new ApiError.FieldErrorItem("memberId", "Cannot remove yourself via member removal."))
            );
        }
        OrganizationMember target = memberRepository.findById(memberId)
            .filter(m -> m.getOrganization().getId().equals(caller.getOrganization().getId()))
            .orElseThrow(() -> new ResourceNotFoundException("Member not found."));
        memberRepository.delete(target);
    }

    @Transactional
    public Map<String, String> regenerateMemberCode() {
        OrganizationMember caller = requireManager();
        Organization org = caller.getOrganization();
        org.setMemberInviteCode(generateUniqueInviteCode());
        organizationRepository.save(org);
        return Map.of("memberInviteCode", org.getMemberInviteCode());
    }

    @Transactional(readOnly = true)
    public OrganizationDashboardResponse getDashboard(String monthParam) {
        OrganizationMember caller = requireManager();
        return buildDashboardForOrg(caller.getOrganization(), monthParam);
    }

    @Transactional(readOnly = true)
    public OrganizationDashboardResponse buildDashboardForOrg(Organization org, String monthParam) {
        String tz = appProperties.getTimezone();
        YearMonth selectedMonth = parseAndValidateMonth(monthParam, ZoneId.of(tz));

        long memberCount = memberRepository.countByOrganizationId(org.getId());
        long sharingCount = memberRepository.countByOrganizationIdAndShareWithOrgTrue(org.getId());
        int minSharing = appProperties.getOrg().getMinSharing();

        if (sharingCount < minSharing) {
            return new OrganizationDashboardResponse(
                false, "NEEDS_MORE_MEMBERS", selectedMonth.toString(),
                memberCount, sharingCount, null, List.of(), null, null, List.of(), List.of()
            );
        }

        LocalDate monthStart = selectedMonth.atDay(1);
        LocalDate monthEnd = selectedMonth.atEndOfMonth();

        List<Object[]> catRows = memberRepository.findMonthlyCategoryTotalsForOrg(org.getId(), monthStart, monthEnd, tz);
        List<Object[]> dayRows = memberRepository.findMonthlyDaysLoggedForOrg(org.getId(), monthStart, monthEnd, tz);

        Map<Long, Integer> daysByMember = new HashMap<>();
        for (Object[] r : dayRows) {
            daysByMember.put(((Number) r[0]).longValue(), ((Number) r[1]).intValue());
        }

        record MemberAccumulator(Long id, String displayName, Map<ActivityCategory, BigDecimal> cats) {}
        Map<Long, MemberAccumulator> memberMap = new LinkedHashMap<>();
        Map<ActivityCategory, BigDecimal> teamByCategory = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory cat : ActivityCategory.values()) {
            teamByCategory.put(cat, BigDecimal.ZERO);
        }
        BigDecimal teamTotalKg = BigDecimal.ZERO;

        for (Object[] r : catRows) {
            Long mId = ((Number) r[0]).longValue();
            String displayName = (String) r[1];
            String catName = r[2] != null ? r[2].toString() : null;
            BigDecimal kg = toBigDecimal(r[3]);

            MemberAccumulator acc = memberMap.computeIfAbsent(mId, id -> {
                EnumMap<ActivityCategory, BigDecimal> emptyCats = new EnumMap<>(ActivityCategory.class);
                for (ActivityCategory c : ActivityCategory.values()) {
                    emptyCats.put(c, BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP));
                }
                return new MemberAccumulator(id, displayName, emptyCats);
            });

            if (catName != null) {
                ActivityCategory cat = ActivityCategory.valueOf(catName);
                acc.cats().put(cat, kg.setScale(4, RoundingMode.HALF_UP));
                teamByCategory.put(cat, teamByCategory.get(cat).add(kg));
                teamTotalKg = teamTotalKg.add(kg);
            }
        }

        BigDecimal scaledTeamTotal = teamTotalKg.setScale(4, RoundingMode.HALF_UP);
        BigDecimal avgPerMember = scaledTeamTotal.divide(BigDecimal.valueOf(sharingCount), 4, RoundingMode.HALF_UP);

        List<OrgCategoryBreakdownDto> byCategory = new ArrayList<>();
        for (ActivityCategory cat : ActivityCategory.values()) {
            BigDecimal catKg = teamByCategory.get(cat).setScale(4, RoundingMode.HALF_UP);
            BigDecimal share = scaledTeamTotal.compareTo(BigDecimal.ZERO) > 0
                ? catKg.multiply(BigDecimal.valueOf(100)).divide(scaledTeamTotal, 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            byCategory.add(new OrgCategoryBreakdownDto(cat, catKg, share));
        }

        List<OrgEmployeeRowDto> perEmployee = new ArrayList<>();
        for (MemberAccumulator acc : memberMap.values()) {
            BigDecimal empTotal = acc.cats().values().stream()
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(4, RoundingMode.HALF_UP);
            BigDecimal diffFromAvg = empTotal.subtract(avgPerMember).setScale(4, RoundingMode.HALF_UP);
            perEmployee.add(new OrgEmployeeRowDto(
                acc.id(),
                acc.displayName(),
                empTotal,
                acc.cats(),
                daysByMember.getOrDefault(acc.id(), 0),
                diffFromAvg
            ));
        }
        perEmployee.sort(Comparator.comparing(e -> e.displayName().toLowerCase(Locale.ROOT)));

        YearMonth prevMonth = selectedMonth.minusMonths(1);
        BigDecimal prevTotal = computeMonthTeamTotal(org.getId(), prevMonth.atDay(1), prevMonth.atEndOfMonth(), tz);
        BigDecimal changePct = null;
        if (prevTotal.compareTo(BigDecimal.ZERO) > 0) {
            changePct = scaledTeamTotal.subtract(prevTotal)
                .multiply(BigDecimal.valueOf(100))
                .divide(prevTotal, 2, RoundingMode.HALF_UP);
        }

        YearMonth trendStartMonth = selectedMonth.minusMonths(11);
        List<Object[]> trendRows = memberRepository.findMonthlyTrendForOrg(
            org.getId(), trendStartMonth.atDay(1), monthEnd, tz
        );
        Map<String, Map<ActivityCategory, BigDecimal>> trendBuckets = new HashMap<>();
        for (Object[] r : trendRows) {
            String ym = r[0].toString();
            ActivityCategory cat = ActivityCategory.valueOf(r[1].toString());
            BigDecimal kg = toBigDecimal(r[2]).setScale(4, RoundingMode.HALF_UP);
            trendBuckets.computeIfAbsent(ym, k -> new EnumMap<>(ActivityCategory.class)).put(cat, kg);
        }

        List<OrgTrendPointDto> trend = new ArrayList<>(12);
        for (int i = 0; i < 12; i++) {
            YearMonth ym = trendStartMonth.plusMonths(i);
            String key = ym.toString();
            Map<ActivityCategory, BigDecimal> rawCats = trendBuckets.getOrDefault(key, Map.of());
            EnumMap<ActivityCategory, BigDecimal> fullCats = new EnumMap<>(ActivityCategory.class);
            BigDecimal mTotal = BigDecimal.ZERO;
            for (ActivityCategory cat : ActivityCategory.values()) {
                BigDecimal val = rawCats.getOrDefault(cat, BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP));
                fullCats.put(cat, val);
                mTotal = mTotal.add(val);
            }
            trend.add(new OrgTrendPointDto(key, mTotal.setScale(4, RoundingMode.HALF_UP), fullCats));
        }

        return new OrganizationDashboardResponse(
            true,
            null,
            selectedMonth.toString(),
            memberCount,
            sharingCount,
            scaledTeamTotal,
            byCategory,
            avgPerMember,
            changePct,
            trend,
            perEmployee
        );
    }

    @Transactional(readOnly = true)
    public OrganizationDashboardResponse requireAvailableDashboardForExport(String monthParam) {
        OrganizationDashboardResponse dashboard = getDashboard(monthParam);
        if (!dashboard.available()) {
            throw new ConflictException("Organization dashboard needs at least " + appProperties.getOrg().getMinSharing() + " sharing members before exporting.");
        }
        return dashboard;
    }

    private BigDecimal computeMonthTeamTotal(Long orgId, LocalDate from, LocalDate to, String tz) {
        List<Object[]> rows = memberRepository.findMonthlyCategoryTotalsForOrg(orgId, from, to, tz);
        BigDecimal total = BigDecimal.ZERO;
        for (Object[] r : rows) {
            if (r[2] != null) {
                total = total.add(toBigDecimal(r[3]));
            }
        }
        return total.setScale(4, RoundingMode.HALF_UP);
    }

    public YearMonth parseAndValidateMonth(String monthParam, ZoneId zone) {
        YearMonth current = YearMonth.now(zone);
        if (monthParam == null || monthParam.isBlank()) {
            return current;
        }
        YearMonth parsed;
        try {
            parsed = YearMonth.parse(monthParam.trim());
        } catch (DateTimeParseException ex) {
            throw new IllegalArgumentException("Month must be in YYYY-MM format");
        }
        if (parsed.isAfter(current) || parsed.isBefore(current.minusMonths(24))) {
            throw new IllegalArgumentException("Month must be within the last 24 months");
        }
        return parsed;
    }

    private OrganizationMember requireManager() {
        User user = getAuthenticatedUser();
        return memberRepository.findByUserIdWithOrganization(user.getId())
            .filter(m -> m.getRole() == OrganizationRole.MANAGER)
            .orElseThrow(() -> new ResourceNotFoundException("Organization manager access not found."));
    }

    private String validateDisplayName(String raw) {
        String trimmed = raw == null ? "" : raw.trim();
        if (trimmed.length() < 2 || trimmed.length() > 60) {
            throw new FieldValidationException(
                "Display name must be between 2 and 60 characters.",
                List.of(new ApiError.FieldErrorItem("displayName", "Display name must be 2 to 60 characters."))
            );
        }
        return trimmed;
    }

    private String generateUniqueInviteCode() {
        for (int attempt = 0; attempt < 25; attempt++) {
            String candidate = codeGenerator.randomInviteCode(10);
            if (!organizationRepository.existsByMemberInviteCodeOrManagerInviteCode(candidate, candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Unable to generate unique invite code");
    }

    private BigDecimal toBigDecimal(Object val) {
        if (val == null) return BigDecimal.ZERO;
        if (val instanceof BigDecimal bd) return bd;
        if (val instanceof Number num) return BigDecimal.valueOf(num.doubleValue());
        return new BigDecimal(val.toString());
    }

    private OrganizationMineResponse toMineResponse(OrganizationMember m, long memberCount) {
        return new OrganizationMineResponse(
            m.getOrganization().getName(),
            m.getRole(),
            m.getDisplayName(),
            m.isShareWithOrg(),
            m.getJoinedAt(),
            memberCount
        );
    }
}
