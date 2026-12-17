package com.sustainability.goal.repository;

import com.sustainability.goal.entity.Goal;
import com.sustainability.goal.entity.GoalStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface GoalRepository extends JpaRepository<Goal, Long> {

    List<Goal> findByUserId(Long userId);

    List<Goal> findByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<Goal> findByUserIdAndStatus(Long userId, GoalStatus status);

    List<Goal> findAllByUserIdAndStatusOrderByCreatedAtDesc(Long userId, GoalStatus status);

    List<Goal> findByStatusAndEndDateBefore(GoalStatus status, LocalDate date);

    List<Goal> findByUserIdAndStatusNot(Long userId, GoalStatus status);
}
