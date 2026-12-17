package com.sustainability.duel.repository;

import com.sustainability.duel.entity.CarbonDuel;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface CarbonDuelRepository extends JpaRepository<CarbonDuel, Long> {

    @EntityGraph(attributePaths = {"challenger", "opponent", "winner"})
    @Query("SELECT d FROM CarbonDuel d WHERE d.challenger.id = :userId OR d.opponent.id = :userId ORDER BY d.createdAt DESC")
    List<CarbonDuel> findAllForUser(@Param("userId") Long userId);
}
