package com.sustainability.baseline.repository;

import com.sustainability.baseline.entity.UserBaseline;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserBaselineRepository extends JpaRepository<UserBaseline, Long> {

    Optional<UserBaseline> findByUserId(Long userId);

    void deleteByUserId(Long userId);
}
