package com.sustainability.admin.repository;

import com.sustainability.admin.entity.AdminAuditLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AdminAuditLogRepository extends JpaRepository<AdminAuditLog, Long> {

    @Query("SELECT a FROM AdminAuditLog a WHERE (:hasAction = false OR a.action = :action) ORDER BY a.createdAt DESC, a.id DESC")
    Page<AdminAuditLog> findFilteredAuditLogs(
        @Param("hasAction") boolean hasAction,
        @Param("action") String action,
        Pageable pageable
    );
}

