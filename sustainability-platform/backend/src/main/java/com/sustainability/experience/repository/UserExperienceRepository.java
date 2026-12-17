package com.sustainability.experience.repository;

import com.sustainability.experience.entity.UserExperience;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface UserExperienceRepository extends JpaRepository<UserExperience, Long> {

    List<UserExperience> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<UserExperience> findByStatusOrderByRatingDescCreatedAtDesc(String status);

    List<UserExperience> findAllByOrderByCreatedAtDesc();
}
