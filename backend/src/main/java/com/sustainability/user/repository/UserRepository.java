package com.sustainability.user.repository;

import com.sustainability.admin.dto.AdminUserResponse;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    Optional<User> findByGoogleSubject(String googleSubject);

    List<User> findAllByRoleAndEnabledTrue(Role role);

    boolean existsByEmail(String email);

    @Query("SELECT COUNT(u) FROM User u WHERE u.role = :role")
    long countByRole(@Param("role") Role role);

    @Query("SELECT COUNT(u) FROM User u WHERE u.role = :role AND u.enabled = :enabled")
    long countByRoleAndEnabled(@Param("role") Role role, @Param("enabled") boolean enabled);

    @Query(
        value = "SELECT new com.sustainability.admin.dto.AdminUserResponse(" +
                "u.id, u.name, u.email, u.role, u.enabled, u.createdAt, COUNT(a.id)) " +
                "FROM User u LEFT JOIN ActivityLog a ON a.user.id = u.id " +
                "WHERE (:hasSearch = false OR LOWER(u.name) LIKE :searchPattern OR LOWER(u.email) LIKE :searchPattern) " +
                "AND (:hasEnabled = false OR u.enabled = :enabled) " +
                "GROUP BY u.id, u.name, u.email, u.role, u.enabled, u.createdAt " +
                "ORDER BY u.createdAt DESC, u.id DESC",
        countQuery = "SELECT COUNT(u) FROM User u " +
                     "WHERE (:hasSearch = false OR LOWER(u.name) LIKE :searchPattern OR LOWER(u.email) LIKE :searchPattern) " +
                     "AND (:hasEnabled = false OR u.enabled = :enabled)"
    )
    Page<AdminUserResponse> findAdminUsers(
        @Param("hasSearch") boolean hasSearch,
        @Param("searchPattern") String searchPattern,
        @Param("hasEnabled") boolean hasEnabled,
        @Param("enabled") boolean enabled,
        Pageable pageable
    );
}
