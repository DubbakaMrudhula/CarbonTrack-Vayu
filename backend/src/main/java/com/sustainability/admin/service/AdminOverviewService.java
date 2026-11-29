package com.sustainability.admin.service;

import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.admin.dto.AdminCategoryOverviewDto;
import com.sustainability.admin.dto.AdminOverviewResponse;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.user.entity.Role;
import com.sustainability.user.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

@Service
public class AdminOverviewService {

    private final UserRepository userRepository;
    private final ActivityLogRepository activityLogRepository;
    private final EmissionFactorRepository emissionFactorRepository;

    public AdminOverviewService(
        UserRepository userRepository,
        ActivityLogRepository activityLogRepository,
        EmissionFactorRepository emissionFactorRepository
    ) {
        this.userRepository = userRepository;
        this.activityLogRepository = activityLogRepository;
        this.emissionFactorRepository = emissionFactorRepository;
    }

    @Transactional(readOnly = true)
    public AdminOverviewResponse getOverview() {
        long totalUsers = userRepository.countByRole(Role.USER);
        long activeUsers = userRepository.countByRoleAndEnabled(Role.USER, true);
        long disabledUsers = userRepository.countByRoleAndEnabled(Role.USER, false);

        long totalActivities = activityLogRepository.count();
        BigDecimal totalKgCo2e = activityLogRepository.sumTotalEmissions();
        if (totalKgCo2e == null) {
            totalKgCo2e = BigDecimal.ZERO;
        }
        totalKgCo2e = totalKgCo2e.setScale(4, RoundingMode.HALF_UP);

        Map<ActivityCategory, AdminCategoryOverviewDto> categoryMap = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory category : ActivityCategory.values()) {
            categoryMap.put(category, AdminCategoryOverviewDto.builder()
                .category(category)
                .activityCount(0L)
                .totalKgCo2e(BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP))
                .build());
        }

        List<Object[]> rows = activityLogRepository.summarizeByCategory();
        for (Object[] row : rows) {
            ActivityCategory category = (ActivityCategory) row[0];
            long count = ((Number) row[1]).longValue();
            BigDecimal sum = row[2] != null
                ? ((BigDecimal) row[2]).setScale(4, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
            categoryMap.put(category, AdminCategoryOverviewDto.builder()
                .category(category)
                .activityCount(count)
                .totalKgCo2e(sum)
                .build());
        }

        long activeFactors = emissionFactorRepository.countActiveFactors();
        long inactiveFactors = emissionFactorRepository.countInactiveFactors();
        long unverifiedFactors = emissionFactorRepository.countUnverifiedFactors();

        return AdminOverviewResponse.builder()
            .totalUsers(totalUsers)
            .activeUsers(activeUsers)
            .disabledUsers(disabledUsers)
            .totalActivities(totalActivities)
            .totalKgCo2e(totalKgCo2e)
            .categoryBreakdown(List.copyOf(categoryMap.values()))
            .activeFactors(activeFactors)
            .inactiveFactors(inactiveFactors)
            .unverifiedFactors(unverifiedFactors)
            .build();
    }
}

