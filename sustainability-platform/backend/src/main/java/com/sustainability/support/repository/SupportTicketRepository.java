package com.sustainability.support.repository;

import com.sustainability.support.entity.SupportTicket;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface SupportTicketRepository extends JpaRepository<SupportTicket, Long> {

    @Query("SELECT t FROM SupportTicket t JOIN FETCH t.createdByUser LEFT JOIN FETCH t.repliedByUser LEFT JOIN FETCH t.organization LEFT JOIN FETCH t.orgRepliedByUser WHERE t.createdByUser.id = :userId ORDER BY t.createdAt DESC, t.id DESC")
    List<SupportTicket> findByCreatorWithUsers(@Param("userId") Long userId);

    @Query("SELECT t FROM SupportTicket t JOIN FETCH t.createdByUser LEFT JOIN FETCH t.repliedByUser LEFT JOIN FETCH t.organization LEFT JOIN FETCH t.orgRepliedByUser WHERE t.id = :id AND t.createdByUser.id = :userId")
    Optional<SupportTicket> findByIdAndCreator(@Param("id") Long id, @Param("userId") Long userId);

    @Query("SELECT t FROM SupportTicket t JOIN FETCH t.createdByUser LEFT JOIN FETCH t.repliedByUser LEFT JOIN FETCH t.organization LEFT JOIN FETCH t.orgRepliedByUser WHERE t.targetLevel = 'ADMIN' AND (:hasStatus = false OR t.status = :status) ORDER BY t.createdAt DESC, t.id DESC")
    List<SupportTicket> findAllForAdmin(@Param("hasStatus") boolean hasStatus, @Param("status") String status);

    @Query("SELECT t FROM SupportTicket t JOIN FETCH t.createdByUser LEFT JOIN FETCH t.repliedByUser LEFT JOIN FETCH t.organization LEFT JOIN FETCH t.orgRepliedByUser WHERE t.organization.id = :orgId AND t.creatorRole = 'USER' AND (:hasStatus = false OR t.status = :status) ORDER BY t.createdAt DESC, t.id DESC")
    List<SupportTicket> findAllForOrganization(@Param("orgId") Long orgId, @Param("hasStatus") boolean hasStatus, @Param("status") String status);

    @Query("SELECT t FROM SupportTicket t JOIN FETCH t.createdByUser LEFT JOIN FETCH t.repliedByUser LEFT JOIN FETCH t.organization LEFT JOIN FETCH t.orgRepliedByUser WHERE t.id = :id AND t.organization.id = :orgId")
    Optional<SupportTicket> findByIdAndOrganization(@Param("id") Long id, @Param("orgId") Long orgId);

    @Query("SELECT t FROM SupportTicket t JOIN FETCH t.createdByUser LEFT JOIN FETCH t.repliedByUser LEFT JOIN FETCH t.organization LEFT JOIN FETCH t.orgRepliedByUser WHERE t.id = :id")
    Optional<SupportTicket> findByIdWithUsers(@Param("id") Long id);

    boolean existsByTicketCode(String ticketCode);
}
