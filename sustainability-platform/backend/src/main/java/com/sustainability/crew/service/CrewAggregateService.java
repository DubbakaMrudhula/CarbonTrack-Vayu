package com.sustainability.crew.service;

import com.sustainability.challenge.service.ChallengeEvaluator;
import com.sustainability.challenge.service.ChallengeEvaluator.ActivityEntry;
import com.sustainability.challenge.service.ChallengeEvaluator.RuleSpec;
import com.sustainability.crew.dto.CrewDtos.CrewChallengeStatusDto;
import com.sustainability.crew.dto.CrewDtos.CrewWeekAggregateDto;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;

/**
 * Pure maths aggregator for privacy-first Friend Crews.
 * Never outputs any per-member breakdown or individual member figures.
 */
public class CrewAggregateService {

    public static final int MIN_SHARING_MEMBERS = 3;

    private final ChallengeEvaluator challengeEvaluator = new ChallengeEvaluator();

    public record MemberWeekInput(
        boolean shareTotals,
        List<ActivityEntry> weekEntries,
        List<BigDecimal> priorFourWeeksCategoryTotals
    ) {}

    public CrewWeekAggregateDto computeWeekAggregate(
        LocalDate weekStart,
        LocalDate weekEnd,
        List<MemberWeekInput> members,
        RuleSpec crewChallengeRule,
        Long challengeTemplateId,
        String challengeCode,
        int minWeeksWithEntries,
        double minAvgKg,
        boolean finalizing
    ) {
        List<MemberWeekInput> sharing = members == null
            ? List.of()
            : members.stream().filter(MemberWeekInput::shareTotals).toList();

        int sharingCount = sharing.size();
        if (sharingCount < MIN_SHARING_MEMBERS) {
            CrewChallengeStatusDto hiddenChallenge = crewChallengeRule != null
                ? new CrewChallengeStatusDto(
                    challengeTemplateId,
                    challengeCode,
                    crewChallengeRule.ruleType(),
                    crewChallengeRule.target(),
                    crewChallengeRule.ruleParams(),
                    null,
                    sharingCount
                )
                : null;
            return new CrewWeekAggregateDto(
                false,
                "NEEDS_MORE_MEMBERS",
                weekStart,
                weekEnd,
                sharingCount,
                null,
                null,
                hiddenChallenge
            );
        }

        BigDecimal totalKg = BigDecimal.ZERO;
        int completedCount = 0;

        for (MemberWeekInput m : sharing) {
            List<ActivityEntry> entries = m.weekEntries() != null ? m.weekEntries() : List.of();
            for (ActivityEntry e : entries) {
                if (e.emissionKg() != null) {
                    totalKg = totalKg.add(e.emissionKg());
                }
            }
            if (crewChallengeRule != null) {
                var eval = challengeEvaluator.evaluate(
                    crewChallengeRule,
                    entries,
                    m.priorFourWeeksCategoryTotals() != null ? m.priorFourWeeksCategoryTotals() : List.of(),
                    minWeeksWithEntries,
                    minAvgKg,
                    finalizing
                );
                if (eval.completed()) {
                    completedCount++;
                }
            }
        }

        BigDecimal avgPerMemberPerDay = totalKg.divide(
            BigDecimal.valueOf((long) sharingCount * 7L),
            4,
            RoundingMode.HALF_UP
        );

        CrewChallengeStatusDto challengeDto = crewChallengeRule != null
            ? new CrewChallengeStatusDto(
                challengeTemplateId,
                challengeCode,
                crewChallengeRule.ruleType(),
                crewChallengeRule.target(),
                crewChallengeRule.ruleParams(),
                completedCount,
                sharingCount
            )
            : null;

        return new CrewWeekAggregateDto(
            true,
            null,
            weekStart,
            weekEnd,
            sharingCount,
            totalKg.setScale(4, RoundingMode.HALF_UP),
            avgPerMemberPerDay,
            challengeDto
        );
    }
}
