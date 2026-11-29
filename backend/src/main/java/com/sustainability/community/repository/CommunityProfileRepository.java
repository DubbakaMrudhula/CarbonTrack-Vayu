package com.sustainability.community.repository;

import com.sustainability.community.entity.CommunityProfile;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CommunityProfileRepository extends JpaRepository<CommunityProfile, Long> {

    Optional<CommunityProfile> findByUserId(Long userId);

    @Query("SELECT c FROM CommunityProfile c JOIN FETCH c.user WHERE LOWER(c.username) = LOWER(:username)")
    Optional<CommunityProfile> findByUsernameIgnoreCase(@Param("username") String username);

    @Query("SELECT COUNT(c) > 0 FROM CommunityProfile c WHERE LOWER(c.username) = LOWER(:username) AND c.user.id <> :userId")
    boolean existsByUsernameIgnoreCaseAndUserIdNot(@Param("username") String username, @Param("userId") Long userId);

    @Query("SELECT COUNT(c) > 0 FROM CommunityProfile c WHERE LOWER(c.username) = LOWER(:username)")
    boolean existsByUsernameIgnoreCase(@Param("username") String username);

    @Query("SELECT c FROM CommunityProfile c JOIN FETCH c.user u " +
           "WHERE c.leaderboardOptIn = true AND c.hiddenByAdmin = false AND c.username IS NOT NULL " +
           "AND u.role = com.sustainability.user.entity.Role.USER AND u.enabled = true")
    List<CommunityProfile> findVisibleLeaderboardProfiles();

    @Query("SELECT c FROM CommunityProfile c " +
           "WHERE (:hasSearch = false OR LOWER(c.username) LIKE :searchPattern) " +
           "AND (:hasOptedIn = false OR c.leaderboardOptIn = :optedIn) " +
           "AND (:hasHidden = false OR c.hiddenByAdmin = :hidden) " +
           "ORDER BY c.updatedAt DESC, c.id DESC")
    Page<CommunityProfile> findAdminProfiles(
        @Param("hasSearch") boolean hasSearch,
        @Param("searchPattern") String searchPattern,
        @Param("hasOptedIn") boolean hasOptedIn,
        @Param("optedIn") boolean optedIn,
        @Param("hasHidden") boolean hasHidden,
        @Param("hidden") boolean hidden,
        Pageable pageable
    );
}
