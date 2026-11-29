package com.sustainability.challenge.repository;

import com.sustainability.challenge.entity.ChallengeTemplate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ChallengeTemplateRepository extends JpaRepository<ChallengeTemplate, Long> {
    List<ChallengeTemplate> findByActiveTrueOrderBySortOrderAscIdAsc();
}
