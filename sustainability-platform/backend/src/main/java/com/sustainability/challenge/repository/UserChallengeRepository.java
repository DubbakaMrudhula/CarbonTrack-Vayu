package com.sustainability.challenge.repository;

import com.sustainability.challenge.entity.UserChallenge;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface UserChallengeRepository extends JpaRepository<UserChallenge, Long> {

    @EntityGraph(attributePaths = {"template"})
    Optional<UserChallenge> findByUserIdAndTemplateIdAndWeekStart(Long userId, Long templateId, LocalDate weekStart);

    List<UserChallenge> findByTemplateIdAndWeekStart(Long templateId, LocalDate weekStart);

    @EntityGraph(attributePaths = {"template"})
    List<UserChallenge> findByUserIdAndWeekStartOrderByJoinedAtAscIdAsc(Long userId, LocalDate weekStart);

    @EntityGraph(attributePaths = {"template"})
    Optional<UserChallenge> findByIdAndUserId(Long id, Long userId);

    long countByUserIdAndWeekStartAndStatus(Long userId, LocalDate weekStart, String status);

    @EntityGraph(attributePaths = {"template"})
    Page<UserChallenge> findByUserIdAndStatusInOrderByWeekStartDescIdDesc(Long userId, Collection<String> statuses, Pageable pageable);

    @EntityGraph(attributePaths = {"template", "user"})
    List<UserChallenge> findByStatusAndWeekStartBefore(String status, LocalDate cutoffWeekStart);

    @EntityGraph(attributePaths = {"template", "user"})
    List<UserChallenge> findByUserIdAndStatusAndWeekStartBefore(Long userId, String status, LocalDate cutoffWeekStart);

    long countByUserIdAndStatus(Long userId, String status);

    @EntityGraph(attributePaths = {"template"})
    List<UserChallenge> findByUserIdAndWeekStartBetweenAndStatus(Long userId, LocalDate from, LocalDate to, String status);
}
