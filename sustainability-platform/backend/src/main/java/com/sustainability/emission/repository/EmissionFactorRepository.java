package com.sustainability.emission.repository;

import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface EmissionFactorRepository extends JpaRepository<EmissionFactor, Long> {

    Optional<EmissionFactor> findByActivityTypeAndUnitAndActiveTrue(String activityType, String unit);

    Optional<EmissionFactor> findByActivityTypeAndUnit(String activityType, String unit);

    List<EmissionFactor> findByCategoryAndActiveTrueOrderBySortOrderAscDisplayNameAsc(ActivityCategory category);

    List<EmissionFactor> findByActiveTrueOrderBySortOrderAscDisplayNameAsc();

    List<EmissionFactor> findByActiveTrueAndVerifiedTrueOrderBySortOrderAscDisplayNameAsc();

    List<EmissionFactor> findByModeGroupAndActiveTrueAndVerifiedTrue(String modeGroup);

    Optional<EmissionFactor> findFirstByActivityTypeAndActiveTrueAndVerifiedTrue(String activityType);

    boolean existsByActivityTypeAndUnit(String activityType, String unit);

    boolean existsByActivityTypeAndUnitAndIdNot(String activityType, String unit, Long id);

    @Query("SELECT COUNT(f) FROM EmissionFactor f WHERE f.active = true")
    long countActiveFactors();

    @Query("SELECT COUNT(f) FROM EmissionFactor f WHERE f.active = false")
    long countInactiveFactors();

    @Query("SELECT COUNT(f) FROM EmissionFactor f WHERE f.verified = false")
    long countUnverifiedFactors();

    @Query(
        "SELECT f FROM EmissionFactor f " +
        "WHERE (:hasCategory = false OR f.category = :category) " +
        "AND (:hasActive = false OR f.active = :active) " +
        "AND (:hasVerified = false OR f.verified = :verified) " +
        "AND (:hasSearch = false OR LOWER(f.activityType) LIKE :searchPattern " +
        "     OR LOWER(f.displayName) LIKE :searchPattern OR LOWER(f.sourceName) LIKE :searchPattern) " +
        "ORDER BY f.category ASC, f.sortOrder ASC, f.displayName ASC, f.id ASC"
    )
    Page<EmissionFactor> findAdminFilteredFactors(
        @Param("hasCategory") boolean hasCategory,
        @Param("category") ActivityCategory category,
        @Param("hasActive") boolean hasActive,
        @Param("active") boolean active,
        @Param("hasVerified") boolean hasVerified,
        @Param("verified") boolean verified,
        @Param("hasSearch") boolean hasSearch,
        @Param("searchPattern") String searchPattern,
        Pageable pageable
    );
}
