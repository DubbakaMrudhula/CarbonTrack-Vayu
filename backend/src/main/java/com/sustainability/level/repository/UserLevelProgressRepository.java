package com.sustainability.level.repository;

import com.sustainability.level.entity.UserLevelProgress;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserLevelProgressRepository extends JpaRepository<UserLevelProgress, Long> {

    Optional<UserLevelProgress> findByUserId(Long userId);
}
