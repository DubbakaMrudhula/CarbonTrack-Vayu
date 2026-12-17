package com.sustainability.analytics.repository;

import com.sustainability.activity.entity.ActivityLog;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.sustainability.emission.entity.ActivityCategory;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Set;

public interface AnalyticsRepository extends JpaRepository<ActivityLog, Long> {

    @Query("SELECT a.category, COALESCE(SUM(a.emissionKgCo2e), 0), COUNT(a) " +
           "FROM ActivityLog a " +
           "WHERE a.user.id = :userId AND a.logDate >= :from AND a.logDate <= :to " +
           "GROUP BY a.category")
    List<Object[]> findCategoryTotals(
        @Param("userId") Long userId,
        @Param("from") LocalDate from,
        @Param("to") LocalDate to
    );

    @Query("SELECT a.logDate, a.category, SUM(a.emissionKgCo2e) " +
           "FROM ActivityLog a " +
           "WHERE a.user.id = :userId AND a.logDate >= :from AND a.logDate <= :to " +
           "GROUP BY a.logDate, a.category " +
           "ORDER BY a.logDate ASC")
    List<Object[]> findDailyCategoryAggregates(
        @Param("userId") Long userId,
        @Param("from") LocalDate from,
        @Param("to") LocalDate to
    );

    @Query("SELECT DISTINCT a.logDate " +
           "FROM ActivityLog a " +
           "WHERE a.user.id = :userId AND a.logDate >= :from AND a.logDate <= :to " +
           "ORDER BY a.logDate ASC")
    List<LocalDate> findDistinctLogDates(
        @Param("userId") Long userId,
        @Param("from") LocalDate from,
        @Param("to") LocalDate to
    );

    @Query("SELECT DISTINCT a.logDate " +
           "FROM ActivityLog a " +
           "WHERE a.user.id = :userId " +
           "ORDER BY a.logDate ASC")
    List<LocalDate> findAllHistoricalLogDates(@Param("userId") Long userId);

    @Query("SELECT a.logDate, SUM(a.emissionKgCo2e) " +
           "FROM ActivityLog a " +
           "WHERE a.user.id = :userId AND a.logDate >= :from AND a.logDate <= :to " +
           "GROUP BY a.logDate " +
           "ORDER BY a.logDate ASC")
    List<Object[]> findDailyTotals(
        @Param("userId") Long userId,
        @Param("from") LocalDate from,
        @Param("to") LocalDate to
    );

    @Query("SELECT a.activityType, a.category, SUM(a.emissionKgCo2e), SUM(a.quantity) " +
           "FROM ActivityLog a " +
           "WHERE a.user.id = :userId AND a.logDate >= :from AND a.logDate <= :to " +
           "GROUP BY a.activityType, a.category " +
           "ORDER BY SUM(a.emissionKgCo2e) DESC")
    List<Object[]> findTopActivityTypes(
        @Param("userId") Long userId,
        @Param("from") LocalDate from,
        @Param("to") LocalDate to
    );

    @Query("SELECT a.user.id, a.category, SUM(a.emissionKgCo2e), COUNT(DISTINCT a.logDate) " +
           "FROM ActivityLog a " +
           "WHERE a.user.role = 'USER' AND a.user.enabled = true AND a.logDate >= :from AND a.logDate <= :to " +
           "GROUP BY a.user.id, a.category")
    List<Object[]> findCohortCategoryAggregates(
        @Param("from") LocalDate from,
        @Param("to") LocalDate to
    );

    @Query("SELECT a.category, COALESCE(SUM(a.emissionKgCo2e), 0), COUNT(a) " +
           "FROM ActivityLog a " +
           "WHERE a.logDate >= :from AND a.logDate <= :to " +
           "GROUP BY a.category")
    List<Object[]> findPlatformCategoryTotals(
        @Param("from") LocalDate from,
        @Param("to") LocalDate to
    );

    @Query("SELECT a.logDate, a.category, SUM(a.emissionKgCo2e) " +
           "FROM ActivityLog a " +
           "WHERE a.logDate >= :from AND a.logDate <= :to " +
           "GROUP BY a.logDate, a.category " +
           "ORDER BY a.logDate ASC")
    List<Object[]> findPlatformDailyCategoryAggregates(
        @Param("from") LocalDate from,
        @Param("to") LocalDate to
    );

    @Query("SELECT COUNT(DISTINCT a.user.id) " +
           "FROM ActivityLog a " +
           "WHERE a.logDate >= :from AND a.logDate <= :to")
    long countPlatformDistinctContributors(
        @Param("from") LocalDate from,
        @Param("to") LocalDate to
    );

    @Query("SELECT a.activityType, COALESCE(MAX(ef.displayName), a.activityType), a.category, COUNT(a), COALESCE(SUM(a.emissionKgCo2e), 0) " +
           "FROM ActivityLog a LEFT JOIN a.emissionFactor ef " +
           "WHERE a.logDate >= :from AND a.logDate <= :to " +
           "GROUP BY a.activityType, a.category " +
           "ORDER BY SUM(a.emissionKgCo2e) DESC")
    List<Object[]> findPlatformTopActivityTypes(
        @Param("from") LocalDate from,
        @Param("to") LocalDate to,
        Pageable pageable
    );

    @Query("SELECT a.user.id, a.category, COALESCE(SUM(a.emissionKgCo2e), 0), COUNT(a) " +
           "FROM ActivityLog a " +
           "WHERE a.user.id IN :userIds AND a.logDate >= :from AND a.logDate <= :to " +
           "GROUP BY a.user.id, a.category")
    List<Object[]> findLeaderboardCategoryAggregates(
        @Param("userIds") Collection<Long> userIds,
        @Param("from") LocalDate from,
        @Param("to") LocalDate to
    );

    @Query("SELECT a.user.id, COUNT(DISTINCT a.logDate) " +
           "FROM ActivityLog a " +
           "WHERE a.user.id IN :userIds AND a.logDate >= :from AND a.logDate <= :to " +
           "GROUP BY a.user.id")
    List<Object[]> findDistinctLoggedDaysByUsers(
        @Param("userIds") Collection<Long> userIds,
        @Param("from") LocalDate from,
        @Param("to") LocalDate to
    );

    @Query("SELECT a.category, COALESCE(ef.modeGroup, 'General'), COUNT(a) " +
           "FROM ActivityLog a LEFT JOIN a.emissionFactor ef " +
           "WHERE a.user.id = :userId AND a.logDate >= :from AND a.logDate <= :to " +
           "GROUP BY a.category, COALESCE(ef.modeGroup, 'General')")
    List<Object[]> findUserModeGroupCounts(
        @Param("userId") Long userId,
        @Param("from") LocalDate from,
        @Param("to") LocalDate to
    );

    @Query("SELECT COALESCE(ef.modeGroup, 'General'), COUNT(a) " +
           "FROM ActivityLog a LEFT JOIN a.emissionFactor ef " +
           "WHERE a.user.id IN :userIds AND a.logDate >= :from AND a.logDate <= :to " +
           "GROUP BY COALESCE(ef.modeGroup, 'General') " +
           "ORDER BY COUNT(a) DESC")
    List<Object[]> findCohortModeGroupCounts(
        @Param("userIds") Set<Long> userIds,
        @Param("from") LocalDate from,
        @Param("to") LocalDate to
    );

    @Query("SELECT COUNT(DISTINCT a.logDate) " +
           "FROM ActivityLog a " +
           "WHERE a.user.id = :userId AND (:hasCat = false OR a.category = :category) " +
           "AND a.logDate >= :from AND a.logDate <= :to")
    long countDistinctLoggedDaysForCategory(
        @Param("userId") Long userId,
        @Param("hasCat") boolean hasCat,
        @Param("category") ActivityCategory category,
        @Param("from") LocalDate from,
        @Param("to") LocalDate to
    );

    @Query("SELECT a.category, COALESCE(ef.modeGroup, 'General'), a.activityType, COALESCE(ef.displayName, a.activityType), ef.displayNameHi, ef.displayNameTe, COALESCE(SUM(a.emissionKgCo2e), 0) " +
           "FROM ActivityLog a LEFT JOIN a.emissionFactor ef " +
           "WHERE a.user.id = :userId AND a.logDate >= :from AND a.logDate <= :to " +
           "GROUP BY a.category, COALESCE(ef.modeGroup, 'General'), a.activityType, COALESCE(ef.displayName, a.activityType), ef.displayNameHi, ef.displayNameTe")
    List<Object[]> findFlowAggregates(
        @Param("userId") Long userId,
        @Param("from") LocalDate from,
        @Param("to") LocalDate to
    );
}

