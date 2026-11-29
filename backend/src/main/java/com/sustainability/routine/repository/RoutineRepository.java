package com.sustainability.routine.repository;

import com.sustainability.routine.entity.Routine;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RoutineRepository extends JpaRepository<Routine, Long> {

    List<Routine> findByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<Routine> findByIdAndUserId(Long id, Long userId);

    long countByUserId(Long userId);

    @EntityGraph(attributePaths = {"user"})
    List<Routine> findByActiveTrueAndAutoLogTrue();
}
