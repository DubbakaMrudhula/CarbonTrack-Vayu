package com.sustainability.organization.repository;

import com.sustainability.organization.entity.OrganizationMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface OrganizationMemberRepository extends JpaRepository<OrganizationMember, Long> {

    @Query("SELECT m FROM OrganizationMember m JOIN FETCH m.organization WHERE m.user.id = :userId")
    Optional<OrganizationMember> findByUserIdWithOrganization(@Param("userId") Long userId);

    Optional<OrganizationMember> findByUserId(Long userId);

    boolean existsByUserId(Long userId);

    long countByOrganizationId(Long organizationId);

    long countByOrganizationIdAndShareWithOrgTrue(Long organizationId);

    List<OrganizationMember> findByOrganizationIdOrderByDisplayNameAscIdAsc(Long organizationId);

    @Query(
        value = "SELECT m.id, m.display_name, a.category, COALESCE(SUM(a.emission_kg_co2e), 0) " +
                "FROM organization_members m " +
                "LEFT JOIN activity_logs a ON a.user_id = m.user_id " +
                "AND a.log_date >= :fromDate AND a.log_date <= :toDate " +
                "AND a.log_date >= CAST((m.joined_at AT TIME ZONE :tz) AS DATE) " +
                "WHERE m.organization_id = :orgId AND m.share_with_org = true " +
                "GROUP BY m.id, m.display_name, a.category " +
                "ORDER BY LOWER(m.display_name) ASC, m.id ASC",
        nativeQuery = true
    )
    List<Object[]> findMonthlyCategoryTotalsForOrg(
        @Param("orgId") Long orgId,
        @Param("fromDate") LocalDate fromDate,
        @Param("toDate") LocalDate toDate,
        @Param("tz") String tz
    );

    @Query(
        value = "SELECT m.id, COUNT(DISTINCT a.log_date) " +
                "FROM organization_members m " +
                "LEFT JOIN activity_logs a ON a.user_id = m.user_id " +
                "AND a.log_date >= :fromDate AND a.log_date <= :toDate " +
                "AND a.log_date >= CAST((m.joined_at AT TIME ZONE :tz) AS DATE) " +
                "WHERE m.organization_id = :orgId AND m.share_with_org = true " +
                "GROUP BY m.id",
        nativeQuery = true
    )
    List<Object[]> findMonthlyDaysLoggedForOrg(
        @Param("orgId") Long orgId,
        @Param("fromDate") LocalDate fromDate,
        @Param("toDate") LocalDate toDate,
        @Param("tz") String tz
    );

    @Query(
        value = "SELECT to_char(a.log_date, 'YYYY-MM'), a.category, COALESCE(SUM(a.emission_kg_co2e), 0) " +
                "FROM organization_members m " +
                "JOIN activity_logs a ON a.user_id = m.user_id " +
                "AND a.log_date >= :fromDate AND a.log_date <= :toDate " +
                "AND a.log_date >= CAST((m.joined_at AT TIME ZONE :tz) AS DATE) " +
                "WHERE m.organization_id = :orgId AND m.share_with_org = true " +
                "GROUP BY to_char(a.log_date, 'YYYY-MM'), a.category " +
                "ORDER BY to_char(a.log_date, 'YYYY-MM') ASC",
        nativeQuery = true
    )
    List<Object[]> findMonthlyTrendForOrg(
        @Param("orgId") Long orgId,
        @Param("fromDate") LocalDate fromDate,
        @Param("toDate") LocalDate toDate,
        @Param("tz") String tz
    );
}
