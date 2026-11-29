package com.sustainability.recommendation.repository;

import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.recommendation.entity.RecommendationTip;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface RecommendationTipRepository extends JpaRepository<RecommendationTip, Long> {

    List<RecommendationTip> findByActiveTrueOrderBySortOrderAsc();

    List<RecommendationTip> findByCategoryAndActiveTrueOrderBySortOrderAsc(ActivityCategory category);

    List<RecommendationTip> findByActivityTypeAndActiveTrue(String activityType);

    List<RecommendationTip> findByModeGroupAndActiveTrue(String modeGroup);

    List<RecommendationTip> findByActiveTrueAndAlternativeActivityTypeInOrderBySortOrderAscIdAsc(Collection<String> alternativeActivityTypes);
}

