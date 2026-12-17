package com.sustainability.crew.repository;

import com.sustainability.crew.entity.Crew;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CrewRepository extends JpaRepository<Crew, Long> {

    Optional<Crew> findByInviteCode(String inviteCode);

    boolean existsByInviteCode(String inviteCode);
}
