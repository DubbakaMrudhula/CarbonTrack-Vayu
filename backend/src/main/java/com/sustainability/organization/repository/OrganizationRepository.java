package com.sustainability.organization.repository;

import com.sustainability.organization.entity.Organization;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface OrganizationRepository extends JpaRepository<Organization, Long> {

    Optional<Organization> findByMemberInviteCode(String code);

    Optional<Organization> findByManagerInviteCode(String code);

    Optional<Organization> findByOwnerUserId(Long ownerUserId);

    boolean existsByMemberInviteCodeOrManagerInviteCode(String memberCode, String managerCode);
}
