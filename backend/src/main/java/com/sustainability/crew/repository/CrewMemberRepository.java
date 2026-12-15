package com.sustainability.crew.repository;

import com.sustainability.crew.entity.CrewMember;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CrewMemberRepository extends JpaRepository<CrewMember, Long> {

    @EntityGraph(attributePaths = {"crew", "crew.owner"})
    List<CrewMember> findByUserIdOrderByJoinedAtAscIdAsc(Long userId);

    long countByUserId(Long userId);

    long countByCrewId(Long crewId);

    @EntityGraph(attributePaths = {"user", "crew", "crew.owner"})
    List<CrewMember> findByCrewIdOrderByJoinedAtAscIdAsc(Long crewId);

    @EntityGraph(attributePaths = {"crew", "crew.owner", "user"})
    Optional<CrewMember> findByCrewIdAndUserId(Long crewId, Long userId);

    @EntityGraph(attributePaths = {"crew", "crew.owner", "user"})
    Optional<CrewMember> findByIdAndCrewId(Long id, Long crewId);

    boolean existsByCrewIdAndNicknameIgnoreCase(Long crewId, String nickname);

    boolean existsByCrewIdAndNicknameIgnoreCaseAndIdNot(Long crewId, String nickname, Long id);
}
