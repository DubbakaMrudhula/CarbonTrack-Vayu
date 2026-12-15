package com.sustainability.duel.service;

import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.duel.dto.DuelDtos.CreateDuelRequest;
import com.sustainability.duel.dto.DuelDtos.DuelSummaryDto;
import com.sustainability.duel.dto.DuelDtos.DuelsOverviewResponse;
import com.sustainability.duel.dto.DuelDtos.StreakShieldDto;
import com.sustainability.duel.entity.CarbonDuel;
import com.sustainability.duel.entity.UserStreakShield;
import com.sustainability.duel.repository.CarbonDuelRepository;
import com.sustainability.duel.repository.UserStreakShieldRepository;
import com.sustainability.exception.ConflictException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Service
public class DuelService {

    private final CarbonDuelRepository duelRepository;
    private final UserStreakShieldRepository shieldRepository;
    private final UserRepository userRepository;
    private final ActivityLogRepository activityLogRepository;

    public DuelService(
        CarbonDuelRepository duelRepository,
        UserStreakShieldRepository shieldRepository,
        UserRepository userRepository,
        ActivityLogRepository activityLogRepository
    ) {
        this.duelRepository = duelRepository;
        this.shieldRepository = shieldRepository;
        this.userRepository = userRepository;
        this.activityLogRepository = activityLogRepository;
    }

    private User getAuthenticatedUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            throw new BadCredentialsException("No authenticated user in security context");
        }
        return userRepository.findByEmail(auth.getName().toLowerCase().trim())
            .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
    }

    @Transactional
    public DuelsOverviewResponse getOverview() {
        User me = getAuthenticatedUser();
        LocalDate today = LocalDate.now();
        List<CarbonDuel> duels = duelRepository.findAllForUser(me.getId());

        List<DuelSummaryDto> summaries = duels.stream().map(duel -> {
            if ("ACTIVE".equals(duel.getStatus()) && duel.getEndDate().isBefore(today)) {
                finalizeDuel(duel);
            }
            return toSummaryDto(duel, me.getId(), today);
        }).toList();

        UserStreakShield shield = shieldRepository.findByUserId(me.getId())
            .orElseGet(() -> UserStreakShield.builder().user(me).shieldsAvailable(0).shieldsUsed(0).build());

        return new DuelsOverviewResponse(
            summaries,
            new StreakShieldDto(
                shield.getShieldsAvailable(),
                shield.getShieldsUsed(),
                shield.getLastEarnedAt(),
                shield.getLastUsedAt()
            )
        );
    }

    @Transactional
    public DuelSummaryDto createDuel(CreateDuelRequest request) {
        User me = getAuthenticatedUser();
        String opponentEmail = request.opponentEmail().toLowerCase().trim();
        if (opponentEmail.equals(me.getEmail().toLowerCase())) {
            throw new IllegalArgumentException("You cannot challenge yourself to a duel.");
        }
        User opponent = userRepository.findByEmail(opponentEmail)
            .orElseThrow(() -> new ResourceNotFoundException("No Vayu user found with email: " + opponentEmail));

        LocalDate today = LocalDate.now();
        String title = StringUtils.hasText(request.title())
            ? request.title().trim()
            : "7-Day Low-Carbon Duel";

        CarbonDuel duel = CarbonDuel.builder()
            .challenger(me)
            .opponent(opponent)
            .title(title)
            .status("PENDING")
            .startDate(today)
            .endDate(today.plusDays(6))
            .build();

        CarbonDuel saved = duelRepository.save(duel);
        return toSummaryDto(saved, me.getId(), today);
    }

    @Transactional
    public DuelSummaryDto respondToDuel(Long duelId, boolean accept) {
        User me = getAuthenticatedUser();
        CarbonDuel duel = duelRepository.findById(duelId)
            .orElseThrow(() -> new ResourceNotFoundException("Duel not found: " + duelId));

        if (!duel.getOpponent().getId().equals(me.getId())) {
            throw new ConflictException("Only the invited opponent can respond to this duel.");
        }
        if (!"PENDING".equals(duel.getStatus())) {
            throw new ConflictException("This duel has already been responded to.");
        }

        LocalDate today = LocalDate.now();
        if (accept) {
            duel.setStatus("ACTIVE");
            duel.setStartDate(today);
            duel.setEndDate(today.plusDays(6));
        } else {
            duel.setStatus("DECLINED");
        }

        CarbonDuel saved = duelRepository.save(duel);
        return toSummaryDto(saved, me.getId(), today);
    }

    @Transactional
    public StreakShieldDto earnShieldFromOffset() {
        User me = getAuthenticatedUser();
        UserStreakShield shield = shieldRepository.findByUserId(me.getId())
            .orElseGet(() -> UserStreakShield.builder().user(me).shieldsAvailable(0).shieldsUsed(0).build());

        if (shield.getShieldsAvailable() >= 5) {
            throw new ConflictException("Maximum of 5 Streak Shields can be held at once.");
        }

        shield.setShieldsAvailable(shield.getShieldsAvailable() + 1);
        shield.setLastEarnedAt(Instant.now());
        UserStreakShield saved = shieldRepository.save(shield);
        return new StreakShieldDto(
            saved.getShieldsAvailable(),
            saved.getShieldsUsed(),
            saved.getLastEarnedAt(),
            saved.getLastUsedAt()
        );
    }

    @Transactional
    public StreakShieldDto useStreakShield() {
        User me = getAuthenticatedUser();
        UserStreakShield shield = shieldRepository.findByUserId(me.getId())
            .orElseThrow(() -> new ConflictException("You do not have any Streak Shields available."));

        if (shield.getShieldsAvailable() <= 0) {
            throw new ConflictException("You do not have any Streak Shields available.");
        }

        shield.setShieldsAvailable(shield.getShieldsAvailable() - 1);
        shield.setShieldsUsed(shield.getShieldsUsed() + 1);
        shield.setLastUsedAt(Instant.now());
        UserStreakShield saved = shieldRepository.save(shield);
        return new StreakShieldDto(
            saved.getShieldsAvailable(),
            saved.getShieldsUsed(),
            saved.getLastEarnedAt(),
            saved.getLastUsedAt()
        );
    }

    private void finalizeDuel(CarbonDuel duel) {
        double cKg = sumEmissions(duel.getChallenger().getId(), duel.getStartDate(), duel.getEndDate());
        double oKg = sumEmissions(duel.getOpponent().getId(), duel.getStartDate(), duel.getEndDate());
        duel.setStatus("COMPLETED");
        if (cKg < oKg) {
            duel.setWinner(duel.getChallenger());
        } else if (oKg < cKg) {
            duel.setWinner(duel.getOpponent());
        }
        duelRepository.save(duel);
    }

    private double sumEmissions(Long userId, LocalDate from, LocalDate to) {
        BigDecimal total = activityLogRepository.sumEmissionsByUserIdBetween(userId, from, to);
        return total != null ? total.doubleValue() : 0.0;
    }

    private DuelSummaryDto toSummaryDto(CarbonDuel duel, Long currentUserId, LocalDate today) {
        double cKg = sumEmissions(duel.getChallenger().getId(), duel.getStartDate(), duel.getEndDate());
        double oKg = sumEmissions(duel.getOpponent().getId(), duel.getStartDate(), duel.getEndDate());
        long remaining = "ACTIVE".equals(duel.getStatus())
            ? Math.max(0, ChronoUnit.DAYS.between(today, duel.getEndDate()) + 1)
            : 0;
        return new DuelSummaryDto(
            duel.getId(),
            duel.getTitle(),
            duel.getStatus(),
            duel.getStartDate(),
            duel.getEndDate(),
            duel.getChallenger().getId(),
            duel.getChallenger().getName(),
            cKg,
            duel.getOpponent().getId(),
            duel.getOpponent().getName(),
            oKg,
            duel.getWinner() != null ? duel.getWinner().getId() : null,
            duel.getWinner() != null ? duel.getWinner().getName() : null,
            duel.getOpponent().getId().equals(currentUserId) && "PENDING".equals(duel.getStatus()),
            remaining
        );
    }
}
