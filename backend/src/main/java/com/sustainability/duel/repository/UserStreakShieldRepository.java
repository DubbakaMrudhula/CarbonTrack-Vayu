package com.sustainability.duel.repository;

import com.sustainability.duel.entity.UserStreakShield;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserStreakShieldRepository extends JpaRepository<UserStreakShield, Long> {

    Optional<UserStreakShield> findByUserId(Long userId);
}
