package com.sustainability.offset.service;

import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.badge.repository.UserBadgeRepository;
import com.sustainability.duel.service.DuelService;
import com.sustainability.exception.ConflictException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.offset.dto.OffsetDtos.ClaimOffsetMilestoneRequest;
import com.sustainability.offset.dto.OffsetDtos.OffsetMilestoneDto;
import com.sustainability.offset.dto.OffsetDtos.OffsetPledgeDto;
import com.sustainability.offset.dto.OffsetDtos.OffsetSummaryResponse;
import com.sustainability.offset.entity.OffsetPledge;
import com.sustainability.offset.repository.OffsetPledgeRepository;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class OffsetService {

    private record MilestoneSpec(String code, String title, String description, int treesPlanted, double requiredCreditKg) {}

    private static final List<MilestoneSpec> MILESTONES = List.of(
        new MilestoneSpec("FIRST_TREE", "First Eco Sapling", "Earned from 25 kg CO2e tracking & badge credit", 1, 25.0),
        new MilestoneSpec("SAPLING_GROVE", "Community Sapling Grove", "100 kg CO2e saved milestone = 2 trees planted", 2, 100.0),
        new MilestoneSpec("CLEAN_FOREST_5", "Clean Canopy Pledge", "250 kg CO2e saved milestone = 5 trees planted", 5, 250.0),
        new MilestoneSpec("CLIMATE_GUARDIAN_10", "Climate Guardian Forest", "500 kg CO2e saved milestone = 10 trees planted", 10, 500.0)
    );

    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private final SecureRandom random = new SecureRandom();

    private final OffsetPledgeRepository pledgeRepository;
    private final UserRepository userRepository;
    private final UserBadgeRepository userBadgeRepository;
    private final ActivityLogRepository activityLogRepository;
    private final ObjectProvider<DuelService> duelServiceProvider;

    public OffsetService(
        OffsetPledgeRepository pledgeRepository,
        UserRepository userRepository,
        UserBadgeRepository userBadgeRepository,
        ActivityLogRepository activityLogRepository
    ) {
        this(pledgeRepository, userRepository, userBadgeRepository, activityLogRepository, null);
    }

    @Autowired
    public OffsetService(
        OffsetPledgeRepository pledgeRepository,
        UserRepository userRepository,
        UserBadgeRepository userBadgeRepository,
        ActivityLogRepository activityLogRepository,
        ObjectProvider<DuelService> duelServiceProvider
    ) {
        this.pledgeRepository = pledgeRepository;
        this.userRepository = userRepository;
        this.userBadgeRepository = userBadgeRepository;
        this.activityLogRepository = activityLogRepository;
        this.duelServiceProvider = duelServiceProvider;
    }

    private User getAuthenticatedUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            throw new BadCredentialsException("No authenticated user in security context");
        }
        return userRepository.findByEmail(auth.getName().toLowerCase().trim())
            .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
    }

    @Transactional(readOnly = true)
    public OffsetSummaryResponse getSummary() {
        User me = getAuthenticatedUser();
        int badgeCount = userBadgeRepository.findByUserId(me.getId()).size();
        long activityCount = activityLogRepository.countByUserId(me.getId());
        double creditKg = computeEarnedCreditKg(badgeCount, activityCount);

        List<OffsetPledge> pledges = pledgeRepository.findByUserIdOrderByClaimedAtDesc(me.getId());
        Set<String> claimedCodes = pledges.stream().map(OffsetPledge::getMilestoneCode).collect(Collectors.toSet());

        List<OffsetMilestoneDto> milestoneDtos = MILESTONES.stream()
            .map(m -> new OffsetMilestoneDto(
                m.code(),
                m.title(),
                m.description(),
                m.treesPlanted(),
                m.requiredCreditKg(),
                creditKg >= m.requiredCreditKg(),
                claimedCodes.contains(m.code())
            ))
            .toList();

        int totalTrees = pledges.stream().mapToInt(OffsetPledge::getTreesPlanted).sum();
        double totalOffsetKg = pledges.stream().mapToDouble(OffsetPledge::getCo2eSavedKg).sum();

        List<OffsetPledgeDto> pledgeDtos = pledges.stream()
            .map(p -> toDto(p, me.getName()))
            .toList();

        return new OffsetSummaryResponse(
            creditKg,
            badgeCount,
            activityCount,
            totalTrees,
            totalOffsetKg,
            milestoneDtos,
            pledgeDtos
        );
    }

    @Transactional
    public OffsetPledgeDto claimMilestone(ClaimOffsetMilestoneRequest request) {
        User me = getAuthenticatedUser();
        String code = request.milestoneCode().trim().toUpperCase();
        MilestoneSpec spec = MILESTONES.stream()
            .filter(m -> m.code().equals(code))
            .findFirst()
            .orElseThrow(() -> new ResourceNotFoundException("Offset milestone not found: " + code));

        if (pledgeRepository.existsByUserIdAndMilestoneCode(me.getId(), spec.code())) {
            throw new ConflictException("You have already claimed this tree-planting milestone.");
        }

        int badgeCount = userBadgeRepository.findByUserId(me.getId()).size();
        long activityCount = activityLogRepository.countByUserId(me.getId());
        double creditKg = computeEarnedCreditKg(badgeCount, activityCount);
        if (creditKg < spec.requiredCreditKg()) {
            throw new ConflictException(
                "Need " + (int) spec.requiredCreditKg() + " kg CO2e impact credit to claim this milestone (current: " + (int) creditKg + " kg)."
            );
        }

        OffsetPledge saved = pledgeRepository.save(OffsetPledge.builder()
            .user(me)
            .milestoneCode(spec.code())
            .title(spec.title())
            .treesPlanted(spec.treesPlanted())
            .co2eSavedKg(spec.requiredCreditKg())
            .certificateCode(generateCertificateCode())
            .build());

        // Reward a Streak Shield when an offsetting action is claimed
        if (duelServiceProvider != null) {
            DuelService duelService = duelServiceProvider.getIfAvailable();
            if (duelService != null) {
                try {
                    duelService.earnShieldFromOffset();
                } catch (Exception ignored) {
                    // Do not fail claim if shield cap (5) is already reached
                }
            }
        }

        return toDto(saved, me.getName());
    }

    private double computeEarnedCreditKg(int badgeCount, long activityCount) {
        return badgeCount * 25.0 + activityCount * 5.0;
    }

    private String generateCertificateCode() {
        StringBuilder sb = new StringBuilder("VAYU-TREE-");
        for (int i = 0; i < 6; i++) {
            sb.append(CODE_CHARS.charAt(random.nextInt(CODE_CHARS.length())));
        }
        return sb.toString();
    }

    private OffsetPledgeDto toDto(OffsetPledge pledge, String recipientName) {
        return new OffsetPledgeDto(
            pledge.getId(),
            pledge.getMilestoneCode(),
            pledge.getTitle(),
            pledge.getTreesPlanted(),
            pledge.getCo2eSavedKg(),
            pledge.getCertificateCode(),
            pledge.getClaimedAt(),
            recipientName
        );
    }
}
