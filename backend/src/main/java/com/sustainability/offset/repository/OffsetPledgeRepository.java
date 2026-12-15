package com.sustainability.offset.repository;

import com.sustainability.offset.entity.OffsetPledge;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OffsetPledgeRepository extends JpaRepository<OffsetPledge, Long> {

    List<OffsetPledge> findByUserIdOrderByClaimedAtDesc(Long userId);

    boolean existsByUserIdAndMilestoneCode(Long userId, String milestoneCode);
}
