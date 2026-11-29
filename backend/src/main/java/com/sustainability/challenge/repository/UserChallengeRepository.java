package com.sustainability.challenge.repository;

import com.sustainability.challenge.entity.UserChallenge;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface UserChallengeRepository extends JpaRepository<UserChallenge, Long> {
    Optional<UserChallenge> findByUserIdAndTemplateIdAndWeekStart(Long userId, Long templateId, LocalDate weekStart);

    List<UserChallenge> findByTemplateIdAndWeekStart(Long templateId, LocalDate weekStart);
}
